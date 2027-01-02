namespace AmberRow.LookupEval;

using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Domain.Autofill;

internal sealed record CaseResult(
    EvalCase Case,
    LabelFacts Facts,
    Lookup? Answer,
    IReadOnlyList<LookupStep> Steps,
    TimeSpan ScanTime,
    TimeSpan LookupTime,
    IReadOnlyList<Exchange> Exchanges
)
{
    public const int FieldCount = 10;

    private static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

    private IReadOnlyList<ProvenField> FromLabel => Case.Exists ? ProvenField.Of(Facts) : [];

    private IReadOnlyList<ProvenField> FromWeb =>
        Answer is null ? [] : ProvenField.Of(Answer.Values);

    public int Proven =>
        FromLabel.Concat(FromWeb).DistinctBy(one => one.Field, StringComparer.Ordinal).Count();

    public bool Aborted => Answer is null;

    public bool Refused => Answer is { Found: false };

    public decimal Dollars => Exchanges.Sum(one => one.Dollars ?? one.AtMost);

    public IReadOnlyList<string> Contradictions =>
        [
            .. FromLabel
                .Concat(FromWeb)
                .Where(one =>
                    Case.Expected.TryGetValue(one.Field, out var accepted)
                    && Expectation.Contradicts(one.Field, one.Value, accepted)
                )
                .Select(one => $"{Case.Id}.{one.Field}"),
        ];

    // Values only, as the run's summary outlives the results and must quote no other site.
    public string Row =>
        string.Create(
            Culture,
            $"| {Case.Id} | {Outcome} | {Proven}/{FieldCount} | {Contradictions.Count} | {ScanTime.TotalSeconds:F0} | {LookupTime.TotalSeconds:F0} | {Dollars * 100:F1} | {Exchanges.Sum(one => one.PagesOpened)} | {(Steps.Any(step => step.Round == 2) ? "yes" : "no")} |\n"
        );

    private string Outcome =>
        Answer switch
        {
            null => "aborted",
            { Found: false } => "not found",
            _ => "found",
        };

    public string Details
    {
        get
        {
            var text = new StringBuilder($"\n### {Case.Id}: {Facts.Name}\n\n");
            if (Case.Label is not null)
            {
                text.Append("Scan, as Claude recorded it:\n\n");
                foreach (var (name, value) in Exchanges[0].ToolInput)
                {
                    if (value is not null && !name.EndsWith("Quote", StringComparison.Ordinal))
                    {
                        text.Append(
                            Culture,
                            $"- {name}: {value} ({Exchanges[0].ToolInput[name + "Quote"]?.ToString() ?? "no quote"})\n"
                        );
                    }
                }
            }

            text.Append(
                "\n| Field | Value | Host | Kind | Quote |\n| --- | --- | --- | --- | --- |\n"
            );
            foreach (var one in FromLabel)
            {
                text.Append(Culture, $"| {one.Field} | {one.Value} | label | label | |\n");
            }

            foreach (var one in FromWeb)
            {
                foreach (var evidence in one.Evidence)
                {
                    text.Append(
                        Culture,
                        $"| {one.Field} | {one.Value} | {new Uri(evidence.Address).Host} | {ProvenField.KindOf(one.Field, evidence.Quote, Exchanges)} | {evidence.Quote.ReplaceLineEndings(" ").Replace('|', '/')} |\n"
                    );
                }
            }

            return text.ToString();
        }
    }

    public JsonObject Record =>
        new()
        {
            ["case"] = Case.Id,
            ["name"] = Facts.Name,
            ["outcome"] = Outcome,
            ["seconds"] = LookupTime.TotalSeconds,
            ["steps"] = new JsonArray([.. Steps.Select(step => JsonValue.Create(step.ToString()))]),
            ["fields"] = new JsonArray([
                .. FromWeb.SelectMany(one =>
                    one.Evidence.Select(evidence => new JsonObject
                    {
                        ["field"] = one.Field,
                        ["value"] = one.Value,
                        ["quote"] = evidence.Quote,
                        ["url"] = evidence.Address,
                        ["kind"] = ProvenField.KindOf(one.Field, evidence.Quote, Exchanges),
                    })
                ),
            ]),
            ["label"] = new JsonArray([
                .. FromLabel.Select(one => JsonValue.Create($"{one.Field}: {one.Value}")),
            ]),
            ["calls"] = new JsonArray([
                .. Exchanges.Select(one => new JsonObject
                {
                    ["status"] = one.Status,
                    ["seconds"] = one.Seconds,
                    ["dollars"] = one.Dollars,
                    ["asked"] =
                        Case.Label is not null && !one.IsResearch && one == Exchanges[0]
                            ? "scan"
                            : one.Asked["messages"]?[0]?["content"]?.ToString(),
                    ["received"] = one.Received,
                }),
            ]),
        };
}
