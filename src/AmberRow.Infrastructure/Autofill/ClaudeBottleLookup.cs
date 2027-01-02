namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.Logging;

internal sealed partial class ClaudeBottleLookup(
    HttpClient client,
    AnthropicOptions options,
    ILogger<ClaudeBottleLookup> logger
) : IBottleLookup
{
    private const decimal SecondRoundCostLimit = 0.10m;

    private static readonly TimeSpan SecondRoundNeeds = TimeSpan.FromSeconds(60);

    private static readonly Lookup NotFound = new(Found: false, new ProvenValues());

    public async Task<Result<Lookup>> LookUp(
        LabelFacts facts,
        Action<LookupStep> report,
        CancellationToken cancellationToken
    )
    {
        var session = new LookupSession(client, options, logger, cancellationToken);
        var first = await Round(
            session,
            LookupPrompt.Request(
                LookupPrompt.FirstMessage(facts),
                facts.OpenFields,
                searches: 3,
                pages: 6,
                pageTokens: 6000
            ),
            round: 1,
            report
        );
        if (first is null)
        {
            return AutofillErrors.LookupFailed;
        }

        var answer = first.Answer;
        if (answer is { Found: false })
        {
            return NotFound;
        }

        var proven = answer is null
            ? new ProvenValues()
            : await Check(session, facts, answer.Claims, first.Pages, 1, report);
        if (proven is null)
        {
            return AutofillErrors.LookupFailed;
        }

        var open = facts.OpenFields.Where(proven.IsWorthAskingFor).ToList();
        if (
            open.Count > 0
            && session.TimeLeft >= SecondRoundNeeds
            && session.UpperBoundCost < SecondRoundCostLimit
            && await SecondRound(session, facts, first, proven, open, report) is { } completed
        )
        {
            return completed;
        }

        if (answer is null)
        {
            LogUnreadableAnswer(logger);
            return AutofillErrors.LookupFailed;
        }

        return new Lookup(Found: true, proven);
    }

    private async Task<Lookup?> SecondRound(
        LookupSession session,
        LabelFacts facts,
        ClaudeTurn first,
        ProvenValues proven,
        IReadOnlyList<LookupField> open,
        Action<LookupStep> report
    )
    {
        var answer = first.Answer;
        var message = LookupPrompt.SecondMessage(
            facts,
            proven,
            answer?.Claims ?? [],
            open,
            first.Pages,
            first.SearchResults
        );
        var second = await Round(
            session,
            LookupPrompt.Request(message, open, searches: 2, pages: 2, pageTokens: 25_000),
            round: 2,
            report
        );
        if (second?.Answer is not { } late)
        {
            return null;
        }

        if (answer is null && !late.Found)
        {
            return NotFound;
        }

        var known = facts with { Producer = facts.Producer ?? proven.Producer?.Value };
        var added = await Check(
            session,
            known,
            late.Claims.Where(claim => open.Contains(claim.Field)),
            [.. first.Pages, .. second.Pages],
            2,
            report,
            answer?.Claims
        );
        return added is null ? null : new Lookup(Found: true, proven.CompletedBy(added));
    }

    private static async Task<ClaudeTurn?> Round(
        LookupSession session,
        JsonObject request,
        int round,
        Action<LookupStep> report
    )
    {
        report(new LookupSearching(round));
        var blocks = await session.Ask(request, block =>
        {
            if (HostBeingRead(block) is { } host)
            {
                report(new LookupReading(round, host));
            }
        });
        return blocks is null ? null : new ClaudeTurn(blocks);
    }

    private static string? HostBeingRead(JsonElement block) =>
        block.Text("type") == "server_tool_use"
        && block.Text("name") == "web_fetch"
        && Uri.TryCreate(block.Property("input").Text("url"), UriKind.Absolute, out var uri)
        && uri.Scheme == Uri.UriSchemeHttps
            ? WithoutWww(uri.Host)
            : null;

    private static string WithoutWww(string host) =>
        host.StartsWith("www.", StringComparison.Ordinal) ? host[4..] : host;

    private async Task<ProvenValues?> Check(
        LookupSession session,
        LabelFacts facts,
        IEnumerable<Claim> claims,
        IReadOnlyList<OpenedPage> pages,
        int round,
        Action<LookupStep> report,
        IEnumerable<Claim>? quotedEarlier = null
    )
    {
        report(new LookupChecking(round));
        var check = LookupCheck.Of(facts, claims, pages, quotedEarlier);
        if (check.ForJudge.Count == 0)
        {
            return check.Settle([]);
        }

        var blocks = await session.Ask(LookupJudge.Request(facts.Name, check.ForJudge), _ => { });
        if (blocks is null)
        {
            return null;
        }

        var judgements = LookupJudge.Read(new ClaudeTurn(blocks).Text, check.ForJudge);
        if (judgements is not null)
        {
            return check.Settle(judgements);
        }

        LogUnreadableVerdict(logger);
        return null;
    }

    [LoggerMessage(LogLevel.Warning, "Claude gave no answer in the Lookup's schema.")]
    private static partial void LogUnreadableAnswer(ILogger logger);

    [LoggerMessage(LogLevel.Warning, "Claude gave no verdict in the judge's schema.")]
    private static partial void LogUnreadableVerdict(ILogger logger);
}
