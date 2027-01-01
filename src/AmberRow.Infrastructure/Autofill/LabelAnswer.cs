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

    public static LabelReading? Parse(JsonElement message, bool labelOnly)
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
        return recorded.ValueKind == JsonValueKind.Object ? Reading(recorded, labelOnly) : null;
    }

    private static LabelReading Reading(JsonElement input, bool labelOnly)
    {
        var recognised =
            input.TryGetProperty("spiritRecognised", out var flag)
            && flag.ValueKind == JsonValueKind.True;
        if (!recognised)
        {
            return LabelReading.NothingRecognised;
        }

        Func<string, Field?> fields = labelOnly
            ? field => QuotedField(input, field)
            : field => SourcedField(input, field);
        var reading = new LabelReading
        {
            Recognised = true,
            Name = TextOf(fields("name")),
            Producer = TextOf(fields("producer")),
            SpiritCategory = CategoryOf(fields("spiritCategory")),
            Style = TextOf(fields("style")),
            Country = CountryOf(fields("country")),
            Region = TextOf(fields("region")),
            AgeInYears = WholeNumberOf(fields("ageInYears")),
            AlcoholByVolume = DecimalOf(fields("alcoholByVolume")),
            VolumeInMillilitres = WholeNumberOf(fields("volumeInMillilitres")),
        };
        return labelOnly
            ? reading
            : reading with
            {
                Description = TextOf(fields("description")),
                Nose = TextOf(fields("nose")),
                Palate = TextOf(fields("palate")),
                Finish = TextOf(fields("finish")),
            };
    }

    private static Suggested<T>? Suggestion<T>(Field? field, Func<JsonElement, T?> value)
        where T : struct =>
        field is { } found && value(found.Value) is { } known
            ? new Suggested<T>(known, found.Source, found.Quote)
            : null;

    private static Suggested<string>? TextOf(Field? field) =>
        field is { Value.ValueKind: JsonValueKind.String } found
        && found.Value.GetString()?.Trim() is { Length: > 0 } text
            ? new Suggested<string>(text, found.Source, found.Quote)
            : null;

    private static Suggested<string>? CountryOf(Field? field) =>
        TextOf(field) is { } country
        && country.Value.ToUpperInvariant() is { Length: 2 } code
        && code.All(char.IsAsciiLetterUpper)
            ? country with
            {
                Value = code,
            }
            : null;

    private static Suggested<SpiritCategory>? CategoryOf(Field? field) =>
        TextOf(field) is { } category && Categories.TryGetValue(category.Value, out var known)
            ? new Suggested<SpiritCategory>(known, category.Source, category.Quote)
            : null;

    private static Suggested<int>? WholeNumberOf(Field? field) =>
        Suggestion(field, value =>
            value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number)
                ? number
                : (int?)null
        );

    private static Suggested<decimal>? DecimalOf(Field? field) =>
        Suggestion(field, value =>
            value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)
                ? Math.Round(number, 1, MidpointRounding.AwayFromZero)
                : (decimal?)null
        );

    // Each field is a plain value; fromLabel names the fields the photo shows. Whatever Claude does not list there
    // is marked for the Owner to check.
    private static Field? SourcedField(JsonElement input, string field) =>
        input.TryGetProperty(field, out var value)
            ? new(value, SourceOf(input, field), Quote: null)
            : null;

    private static FieldSource SourceOf(JsonElement input, string field) =>
        FromLabel(input, field) ? FieldSource.Label : FieldSource.ModelKnowledge;

    private static Field? QuotedField(JsonElement input, string field) =>
        input.TryGetProperty(field, out var value)
        && Text(input, field + LabelOnlyPrompt.QuoteSuffix)?.Trim()
            is { Length: > 0 and <= LabelOnlyPrompt.QuoteMaximumLength } quote
            ? new(value, FieldSource.Label, quote)
            : null;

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

    private readonly record struct Field(JsonElement Value, FieldSource Source, string? Quote);
}
