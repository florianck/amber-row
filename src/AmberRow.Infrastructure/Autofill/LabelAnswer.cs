namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json;
using AmberRow.Domain.Autofill;

internal static class LabelAnswer
{
    private static readonly Dictionary<string, SuggestedSpiritCategory> Categories = new(
        StringComparer.Ordinal
    )
    {
        ["whisky"] = SuggestedSpiritCategory.Whisky,
        ["brandy-and-cognac"] = SuggestedSpiritCategory.BrandyAndCognac,
        ["rum"] = SuggestedSpiritCategory.Rum,
        ["gin"] = SuggestedSpiritCategory.Gin,
        ["vodka"] = SuggestedSpiritCategory.Vodka,
        ["tequila-and-mezcal"] = SuggestedSpiritCategory.TequilaAndMezcal,
        ["liqueur"] = SuggestedSpiritCategory.Liqueur,
        ["other"] = SuggestedSpiritCategory.Other,
    };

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

    private static Suggested<SuggestedSpiritCategory>? CategoryOf(JsonElement input) =>
        TextOf(input, "spiritCategory") is { } category
        && Categories.TryGetValue(category.Value, out var known)
            ? new Suggested<SuggestedSpiritCategory>(known, category.Source)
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

    private static (JsonElement Value, FieldSource Source)? Field(
        JsonElement input,
        string field
    ) =>
        input.TryGetProperty(field, out var suggested)
        && suggested.ValueKind == JsonValueKind.Object
        && suggested.TryGetProperty("value", out var value)
            ? (value, SourceOf(suggested))
            : null;

    // Whatever Claude does not attribute to the label is marked for the Owner to check.
    private static FieldSource SourceOf(JsonElement suggested) =>
        Text(suggested, "source") == "label" ? FieldSource.Label : FieldSource.ModelKnowledge;

    private static string? Text(JsonElement element, string property) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
