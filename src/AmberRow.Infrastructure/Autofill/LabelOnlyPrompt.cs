namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json.Nodes;

internal static class LabelOnlyPrompt
{
    public const string QuoteSuffix = "Quote";

    public const int QuoteMaximumLength = 100;

    private static readonly (string Field, string Type)[] Fields =
    [
        ("name", "string"),
        ("producer", "string"),
        ("spiritCategory", "string"),
        ("style", "string"),
        ("country", "string"),
        ("region", "string"),
        ("ageInYears", "integer"),
        ("alcoholByVolume", "number"),
        ("volumeInMillilitres", "integer"),
    ];

    public const string System = """
        You read the labels of a bottle of spirits from its photos for the form of a home bar app.
        The photos show the same bottle from different sides, e.g. the front label, the back label and a detail of a label. Never take them for several bottles.
        The back label often holds the details: strength, volume, age, region and producer.
        Always answer by calling the tool record_bottle, and only with it.
        Record only what is printed on the bottle or unmistakable on the photos. Never add anything from memory, even if you know the bottle well; leave it null.
        If several bottles are visible on a photo, describe only the bottle in front or in the centre.
        If the photos show no bottle of spirits, set spiritRecognised to false and every field to null.
        Each field has a second one ending in Quote: the words you read that show the value, copied in the label's spelling, at most 100 characters. A value without its quote is thrown away.
        spiritCategory may follow from the printed words, e.g. Single Malt is whisky. country may follow from a printed region or legal term, e.g. Scotch is GB. Quote those words.
        ageInYears is only an age printed on the bottle. Without a printed age it is null; never guess it, also not from a year or a number in the name.
        name is the bottling's name as a guest would order it, e.g. "Lagavulin 16". Keep name, producer and region as written on the label.
        Write style in German, and keep established terms such as Single Malt or London Dry Gin as they are.
        country is the ISO 3166-1 alpha-2 code of the country it was made in.
        alcoholByVolume is in percent, volumeInMillilitres in millilitres, ageInYears in whole years.
        """;

    public static JsonObject InputSchema()
    {
        var properties = new JsonObject
        {
            ["spiritRecognised"] = new JsonObject { ["type"] = "boolean" },
        };
        foreach (var (field, type) in Fields)
        {
            properties[field] =
                field == "spiritCategory"
                    ? LabelPrompt.NullableCategory()
                    : LabelPrompt.Nullable(type);
            properties[field + QuoteSuffix] = LabelPrompt.Nullable("string");
        }

        return LabelPrompt.ObjectRequiringAll(properties);
    }
}
