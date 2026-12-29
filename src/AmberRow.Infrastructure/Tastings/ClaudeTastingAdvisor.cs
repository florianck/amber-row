namespace AmberRow.Infrastructure.Tastings;

using System.Security.Cryptography;
using System.Text.Json.Nodes;
using AmberRow.Application.Tastings;
using AmberRow.Domain;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.Logging;

internal sealed partial class ClaudeTastingAdvisor(
    HttpClient client,
    AnthropicOptions options,
    ILogger<ClaudeTastingAdvisor> logger
) : ITastingAdvisor
{
    private const string Effort = "medium";

    // Thinking counts towards this limit too.
    private const int MaximumAnswerTokens = 8000;

    // Bounds what one suggestion can cost.
    private const int MaximumOfferedBottles = 100;

    public async Task<Result<TastingSuggestion>> Suggest(
        IReadOnlyList<BottleOnOffer> offered,
        int count,
        string? wish,
        CancellationToken cancellationToken
    )
    {
        var refs = Referenced(offered);
        var message = await new ClaudeMessages(client, options, logger).Send(
            Body(refs, count, wish),
            cancellationToken
        );
        if (message is not { } answer)
        {
            return TastingsErrors.SuggestionFailed;
        }

        if (TastingAnswer.Parse(answer, refs) is { } suggestion)
        {
            return suggestion;
        }

        LogUnreadableAnswer(logger, TastingAnswer.StopReason(answer));
        return TastingsErrors.SuggestionFailed;
    }

    // Refs stand in for the ids, which never leave the app.
    private static Dictionary<string, BottleOnOffer> Referenced(
        IReadOnlyList<BottleOnOffer> offered
    )
    {
        var drawn = offered.ToArray();
        RandomNumberGenerator.Shuffle(drawn.AsSpan());
        return drawn
            .Take(MaximumOfferedBottles)
            .OrderBy(bottle => bottle.Name, StringComparer.OrdinalIgnoreCase)
            .Select((bottle, index) => (Ref: $"b{index + 1}", Bottle: bottle))
            .ToDictionary(entry => entry.Ref, entry => entry.Bottle, StringComparer.Ordinal);
    }

    private static JsonObject Body(
        Dictionary<string, BottleOnOffer> refs,
        int count,
        string? wish
    ) =>
        new()
        {
            ["max_tokens"] = MaximumAnswerTokens,
            ["system"] = TastingPrompt.System,
            ["output_config"] = new JsonObject
            {
                ["effort"] = Effort,
                ["format"] = new JsonObject
                {
                    ["type"] = "json_schema",
                    ["schema"] = TastingPrompt.Schema(),
                },
            },
            ["messages"] = new JsonArray(
                new JsonObject
                {
                    ["role"] = "user",
                    ["content"] = TastingPrompt.UserMessage(refs, count, wish),
                }
            ),
        };

    [LoggerMessage(
        LogLevel.Warning,
        "Claude gave no answer in the Tasting's schema, stop reason {StopReason}."
    )]
    private static partial void LogUnreadableAnswer(ILogger logger, string? stopReason);
}
