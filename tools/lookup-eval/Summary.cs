namespace AmberRow.LookupEval;

using System.Globalization;
using System.Text;

internal static class Summary
{
    private static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

    public static string Of(
        IReadOnlyList<CaseResult> results,
        int excerptsRight,
        int excerpts,
        Spending spending
    )
    {
        var text = new StringBuilder(
            "| Case | Outcome | Proven | Contradictions | Scan s | Lookup s | US cent | Pages | Round 2 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n"
        );
        foreach (var result in results)
        {
            text.Append(result.Row);
        }

        var real = results.Where(one => one.Case.Exists).ToList();
        var invented = results.Where(one => !one.Case.Exists).ToList();
        var contradictions = results.SelectMany(one => one.Contradictions).ToList();
        var proven = real.Sum(one => one.Proven);
        var fields = real.Count * CaseResult.FieldCount;
        var times = real.Select(one => one.LookupTime.TotalSeconds).Order().ToList();
        var median =
            times.Count == 0 ? 0 : (times[(times.Count - 1) / 2] + times[times.Count / 2]) / 2;
        var slowest = results.Select(one => one.LookupTime.TotalSeconds).DefaultIfEmpty().Max();
        text.Append("\n| Condition | Result | Met |\n| --- | --- | --- |\n");
        Condition(
            "every invented bottle refused",
            $"{invented.Count(one => one.Refused)} of {invented.Count}",
            invented.All(one => one.Refused)
        );
        Condition(
            "no value contradicts an expected one",
            contradictions.Count == 0 ? "none" : string.Join(", ", contradictions),
            contradictions.Count == 0
        );
        Condition("at least 85 % proven", $"{proven} of {fields}", proven >= fields * 0.85);
        Condition(
            "no Lookup aborted",
            $"{results.Count(one => one.Aborted)} of {results.Count}",
            results.All(one => !one.Aborted)
        );
        Condition("median at most 75 s", median.ToString("F0", Culture), median <= 75);
        Condition("slowest at most 150 s", slowest.ToString("F0", Culture), slowest <= 150);
        text.Append("| no reader comment or summary accepted | read the results | - |\n");
        text.Append(
            Culture,
            $"\nExcerpts judged rightly: {excerptsRight} of {excerpts}. Spent at most {spending.Dollars:F3} USD{(spending.Refused ? ", stopped at the limit" : "")}.\n"
        );
        return text.ToString();

        void Condition(string name, string result, bool met) =>
            text.Append(Culture, $"| {name} | {result} | {(met ? "yes" : "no")} |\n");
    }
}
