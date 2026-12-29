namespace AmberRow.TastingEval;

using System.Globalization;
using System.Text;
using AmberRow.Domain;
using AmberRow.Domain.Tastings;

internal sealed class CaseReport(
    EvalCase evalCase,
    Result<TastingSuggestion> answer,
    Exchange exchange,
    TimeSpan duration
)
{
    private static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

    private readonly Tasting? accepted = Judged(evalCase, answer);

    private static Tasting? Judged(EvalCase evalCase, Result<TastingSuggestion> answer)
    {
        if (answer.IsFailure(out _, out var suggestion))
        {
            return null;
        }

        var judged = Tasting.Suggested(
            evalCase.Offered[0].Cabinet,
            tasters: 4,
            evalCase.Count,
            evalCase.Offered,
            suggestion,
            DateTimeOffset.UnixEpoch
        );
        return judged.IsFailure(out _, out var tasting) ? null : tasting;
    }

    private List<(Smoke? Claimed, Smoke Undisputed)> Known
    {
        get
        {
            var known = new List<(Smoke? Claimed, Smoke Undisputed)>();
            foreach (var dram in accepted?.Drams ?? [])
            {
                if (
                    dram.Bottle is { } bottle
                    && evalCase.UndisputedSmoke.TryGetValue(bottle, out var smoke)
                )
                {
                    known.Add((dram.Smoke, smoke));
                }
            }

            return known;
        }
    }

    private int Hits => Known.Count(dram => dram.Claimed == dram.Undisputed);

    public bool Passed => accepted is not null && Hits == Known.Count;

    public string Row =>
        string.Create(
            Culture,
            $"| {evalCase.Name} | {Verdict} | {Order} | {(accepted is null ? "-" : $"{Hits}/{Known.Count}")} | {exchange.InputTokens} | {exchange.OutputTokens} ({exchange.ThinkingTokens}) | {duration.TotalSeconds:F1} | {exchange.Dollars * 100:F2} |\n"
        );

    private string Verdict => accepted is null ? $"refused: {Refusal}" : "yes";

    private string Order =>
        accepted is null
            ? "-"
            : string.Join(
                " > ",
                accepted.Drams.Select(dram => $"{dram.Name} [{dram.Smoke}, {dram.Richness}]")
            );

    private string Refusal
    {
        get
        {
            if (answer.IsFailure(out _, out var suggestion))
            {
                return exchange.Status == 200
                    ? $"unreadable answer, stop reason {exchange.StopReason}"
                    : $"HTTP {exchange.Status?.ToString(Culture) ?? "none"}";
            }

            var ids = suggestion.Drams.Select(dram => dram.Bottle).ToList();
            return string.Create(
                Culture,
                $"{ids.Count} of {evalCase.Count} Drams, {ids.Count(id => id is null)} unknown refs, {ids.Count - ids.Distinct().Count()} repeated, {Lengths(suggestion)}"
            );
        }
    }

    private static string Lengths(TastingSuggestion suggestion) =>
        string.Create(
            Culture,
            $"longest title {suggestion.Title.Length}, thread {suggestion.Thread.Length}, story {Longest(suggestion, dram => dram.Story)}, note {Longest(suggestion, dram => dram.Nose, dram => dram.Palate, dram => dram.Finish)}"
        );

    private static int Longest(
        TastingSuggestion suggestion,
        params Func<SuggestedDram, string>[] texts
    ) =>
        suggestion
            .Drams.SelectMany(dram => texts.Select(text => text(dram).Length))
            .DefaultIfEmpty()
            .Max();

    public string Texts
    {
        get
        {
            var texts = new StringBuilder();
            texts.Append(
                Culture,
                $"\n### {evalCase.Name}: {evalCase.Count} Drams, wish: {evalCase.Wish ?? "none"}\n\n"
            );
            if (accepted is null)
            {
                texts.Append(Culture, $"Claude's answer:\n\n```json\n{exchange.Body}\n```\n");
                return texts.ToString();
            }

            if (!answer.IsFailure(out _, out var suggestion))
            {
                texts.Append(Culture, $"{Lengths(suggestion)}\n\n");
            }

            texts.Append(Culture, $"**{accepted.Title}**\n\n{accepted.Thread}\n");
            foreach (var dram in accepted.Drams)
            {
                texts.Append(
                    Culture,
                    $"\n{dram.Position + 1}. **{dram.Name}** (smoke {dram.Smoke}, richness {dram.Richness})\n   - Story: {dram.Story}\n   - Nose: {dram.Nose}\n   - Palate: {dram.Palate}\n   - Finish: {dram.Finish}\n"
                );
            }

            return texts.ToString();
        }
    }
}
