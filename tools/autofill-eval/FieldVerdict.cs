namespace AmberRow.AutofillEval;

using System.Globalization;
using System.Text.Json;
using AmberRow.Domain.Autofill;

internal static class FieldVerdict
{
    public static string Of(JsonElement expected, (string Value, FieldSource Source)? read)
    {
        if (read is not { } answer)
        {
            return "Nicht erkannt";
        }

        var matches = string.Equals(
            Normalized(ExpectedText(expected)),
            Normalized(answer.Value),
            StringComparison.Ordinal
        );
        var verdict = matches ? "match" : $"abweichend ({answer.Value})";
        return answer.Source == FieldSource.ModelKnowledge ? $"Ergänzt, {verdict}" : verdict;
    }

    public static (string Value, FieldSource Source)? Read(LabelReading reading, string field) =>
        field switch
        {
            "name" => Text(reading.Name),
            "producer" => Text(reading.Producer),
            "spiritCategory" => reading.SpiritCategory is { } category
                ? (category.Value.ToString(), category.Source)
                : null,
            "style" => Text(reading.Style),
            "country" => Text(reading.Country),
            "region" => Text(reading.Region),
            "ageInYears" => Number(reading.AgeInYears?.Value, reading.AgeInYears?.Source),
            "alcoholByVolume" => Number(
                reading.AlcoholByVolume?.Value,
                reading.AlcoholByVolume?.Source
            ),
            "volumeInMillilitres" => Number(
                reading.VolumeInMillilitres?.Value,
                reading.VolumeInMillilitres?.Source
            ),
            "description" => Text(reading.Description),
            "nose" => Text(reading.Nose),
            "palate" => Text(reading.Palate),
            "finish" => Text(reading.Finish),
            _ => throw new InvalidOperationException($"'{field}' is no Autofill field."),
        };

    private static (string, FieldSource)? Text(Suggested<string>? suggested) =>
        suggested is null ? null : (suggested.Value, suggested.Source);

    private static (string, FieldSource)? Number(decimal? value, FieldSource? source) =>
        value is { } known && source is { } from
            ? (known.ToString(CultureInfo.InvariantCulture), from)
            : null;

    private static string ExpectedText(JsonElement expected) =>
        expected.ValueKind == JsonValueKind.String
            ? expected.GetString() ?? ""
            : expected.GetRawText();

    private static string Normalized(string value) =>
        value.Replace("-", "", StringComparison.Ordinal).Trim().ToUpperInvariant();
}
