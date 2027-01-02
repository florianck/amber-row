namespace AmberRow.LookupEval;

using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

internal sealed record ProvenField(string Field, string Value, IReadOnlyList<Evidence> Evidence)
{
    public static IReadOnlyList<ProvenField> Of(LabelFacts label) =>
        Given(
            ("producer", label.Producer),
            ("country", label.Country),
            ("region", label.Region),
            ("style", label.Style),
            ("ageInYears", label.AgeInYears?.ToString(CultureInfo.InvariantCulture)),
            (
                "alcoholByVolume",
                label.AlcoholByVolume?.ToString("0.##", CultureInfo.InvariantCulture)
            )
        );

    public static IReadOnlyList<ProvenField> Of(ProvenValues values) =>
        [
            .. new[]
            {
                From("producer", values.Producer),
                From("country", values.Country),
                From("region", values.Region),
                From("style", values.Style),
                values.AgeInYears is { } age
                    ? new(
                        "ageInYears",
                        age.Value?.ToString(CultureInfo.InvariantCulture) ?? Expectation.None,
                        age.Evidence
                    )
                    : null,
                values.AlcoholByVolume is { } strength
                    ? new(
                        "alcoholByVolume",
                        strength.Value.ToString("0.##", CultureInfo.InvariantCulture),
                        strength.Evidence
                    )
                    : null,
                From("description", values.Description),
                From("nose", values.Nose),
                From("palate", values.Palate),
                From("finish", values.Finish),
            }.OfType<ProvenField>(),
        ];

    // The judge's verdict on a quote, read from the calls because the Lookup does not hand it out.
    public static string KindOf(string field, string quote, IEnumerable<Exchange> exchanges)
    {
        var name = field == "ageInYears" ? "ageStatement" : field;
        foreach (
            var judged in exchanges.Where(one => !one.IsResearch && one.Text.Length > 0).Reverse()
        )
        {
            var content = judged.Asked["messages"]?[0]?["content"]?.ToString() ?? "";
            var claim = Named(
                Parsed(content[content.IndexOf('[', StringComparison.Ordinal)..]),
                name
            );
            var number = claim
                ?["quotes"]?.AsArray()
                .FirstOrDefault(one => one?["quote"]?.ToString() == quote)
                ?["number"]?.GetValue<int>();
            var verdict = Named(Parsed(judged.Text)?["fields"], name)
                ?["quotes"]?.AsArray()
                .FirstOrDefault(one => one?["quote"]?.GetValue<int>() == number);
            if (number is not null && verdict is not null)
            {
                return verdict["kind"]?.ToString() ?? "-";
            }
        }

        return "-";
    }

    private static JsonNode? Named(JsonNode? fields, string name) =>
        fields?.AsArray().FirstOrDefault(one => one?["field"]?.ToString() == name);

    private static JsonNode? Parsed(string json)
    {
        try
        {
            return JsonNode.Parse(json);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static ProvenField? From(string field, Proven<string>? proven) =>
        proven is null ? null : new ProvenField(field, proven.Value, proven.Evidence);

    private static IReadOnlyList<ProvenField> Given(
        params (string Field, string? Value)[] fields
    ) =>
        [
            .. fields
                .Where(one => !string.IsNullOrWhiteSpace(one.Value))
                .Select(one => new ProvenField(one.Field, one.Value ?? "", [])),
        ];
}
