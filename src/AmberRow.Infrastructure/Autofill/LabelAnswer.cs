namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

internal static class LabelAnswer
{
    private static readonly Dictionary<string, SpiritCategory> Categories =
        Enum.GetValues<SpiritCategory>()
            .ToDictionary(
                category => JsonNamingPolicy.KebabCaseLower.ConvertName(category.ToString()),
                StringComparer.Ordinal
            );

    public static IEnumerable<string> CategoryNames => Categories.Keys;

    public static LabelReading? Parse(JsonElement message)
    {
        if (
            !message.TryGetProperty("content", out var content)
            || content.ValueKind != JsonValueKind.Array
        )
        {
            return null;
        }

        var recorded = content
            .EnumerateArray()
            .Where(block =>
                Text(block, "type") == "tool_use" && Text(block, "name") == LabelPrompt.Tool
            )
            .Select(block => block.TryGetProperty("input", out var input) ? input : default)
            .FirstOrDefault(input => input.ValueKind == JsonValueKind.Object);
        return recorded.ValueKind == JsonValueKind.Object ? Reading(recorded) : null;
    }

    private static LabelReading Reading(JsonElement input)
    {
        var recognised =
            input.TryGetProperty("spiritRecognised", out var flag)
            && flag.ValueKind == JsonValueKind.True;
        return !recognised
            ? LabelReading.NothingRecognised
            : new LabelReading
            {
                Recognised = true,
                Name = TextOf(input, "name"),
                Producer = TextOf(input, "producer"),
                SpiritCategory = CategoryOf(input),
                Style = TextOf(input, "style"),
                Country = CountryOf(input),
                Region = TextOf(input, "region"),
                AgeInYears = WholeNumberOf(input, "ageInYears"),
                AlcoholByVolume = DecimalOf(input, "alcoholByVolume"),
                VolumeInMillilitres = WholeNumberOf(input, "volumeInMillilitres"),
                Description = TextOf(input, "description"),
                Nose = TextOf(input, "nose"),
                Palate = TextOf(input, "palate"),
                Finish = TextOf(input, "finish"),
            };
    }

    private static Suggested<T>? Suggestion<T>(
        JsonElement input,
        string field,
        Func<JsonElement, T?> value
    )
        where T : struct =>
        Field(input, field) is { } found && value(found.Value) is { } known
            ? new Suggested<T>(known, found.Source)
            : null;

    private static Suggested<string>? TextOf(JsonElement input, string field) =>
        Field(input, field) is { Value.ValueKind: JsonValueKind.String } found
        && found.Value.GetString()?.Trim() is { Length: > 0 } text
            ? new Suggested<string>(text, found.Source)
            : null;

    private static Suggested<string>? CountryOf(JsonElement input) =>
        TextOf(input, "country") is { } country
        && country.Value.ToUpperInvariant() is { Length: 2 } code
        && code.All(char.IsAsciiLetterUpper)
            ? country with
            {
                Value = code,
            }
            : null;

    private static Suggested<SpiritCategory>? CategoryOf(JsonElement input) =>
        TextOf(input, "spiritCategory") is { } category
        && Categories.TryGetValue(category.Value, out var known)
            ? new Suggested<SpiritCategory>(known, category.Source)
            : null;

    private static Suggested<int>? WholeNumberOf(JsonElement input, string field) =>
        Suggestion(input, field, value =>
            value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number)
                ? number
                : (int?)null
        );

    private static Suggested<decimal>? DecimalOf(JsonElement input, string field) =>
        Suggestion(input, field, value =>
            value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)
                ? Math.Round(number, 1, MidpointRounding.AwayFromZero)
                : (decimal?)null
        );

    // Each field is a plain value; fromLabel names the fields the photo shows. Whatever Claude does not list there
    // is marked for the Owner to check.
    private static (JsonElement Value, FieldSource Source)? Field(
        JsonElement input,
        string field
    ) => input.TryGetProperty(field, out var value) ? (value, SourceOf(input, field)) : null;

    private static FieldSource SourceOf(JsonElement input, string field) =>
        FromLabel(input, field) ? FieldSource.Label : FieldSource.ModelKnowledge;

    private static bool FromLabel(JsonElement input, string field) =>
        input.TryGetProperty(LabelPrompt.FromLabel, out var fields)
        && fields.ValueKind == JsonValueKind.Array
        && fields
            .EnumerateArray()
            .Any(named =>
                named.ValueKind == JsonValueKind.String
                && string.Equals(named.GetString(), field, StringComparison.Ordinal)
            );

    private static string? Text(JsonElement element, string property) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
