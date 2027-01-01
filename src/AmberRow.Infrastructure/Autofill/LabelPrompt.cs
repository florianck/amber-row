namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json.Nodes;

internal static class LabelPrompt
{
    public const string Tool = "record_bottle";

    public const string FromLabel = "fromLabel";

    public static readonly string[] TextFields =
    [
        "name",
        "producer",
        "style",
        "region",
        "description",
        "nose",
        "palate",
        "finish",
    ];

    public const string System = """
        You read the labels of a bottle of spirits from its photos and fill in the form of a home bar app.
        The photos show the same bottle from different sides, e.g. the front label, the back label and a detail of a label. Never take them for several bottles.
        The back label often holds the details: strength, volume, age, cask, region and producer.
        Always answer by calling the tool record_bottle, and only with it.
        Use only what the photos show and what you know yourself; you cannot search the web.
        If several bottles are visible on a photo, describe only the bottle in front or in the centre.
        If the photos show no bottle of spirits, set spiritRecognised to false and every field to null.
        Give every field as a plain value, and list in fromLabel the fields any of the photos shows; leave out the ones you only know yourself.
        Give null for a field you do not know. Never invent an age, strength or volume you can neither read nor know.
        Write style, description, nose, palate and finish in German. Keep proper names such as name, producer and region as written on the label.
        name is the bottling's name as a guest would order it, e.g. "Lagavulin 16". country is the ISO 3166-1 alpha-2 code of the country it was made in.
        alcoholByVolume is in percent, volumeInMillilitres in millilitres, ageInYears in whole years.
        description is two or three sentences for a drinks menu; nose, palate and finish are a few words each.
        """;

    public const string Request = "Fill in the form for the bottle on these photos.";

    public static JsonObject InputSchema()
    {
        var properties = new JsonObject
        {
            ["spiritRecognised"] = new JsonObject { ["type"] = "boolean" },
        };
        foreach (var text in TextFields)
        {
            properties[text] = Nullable("string");
        }

        properties["country"] = Nullable("string");
        properties["spiritCategory"] = NullableCategory();
        properties["ageInYears"] = Nullable("integer");
        properties["alcoholByVolume"] = Nullable("number");
        properties["volumeInMillilitres"] = Nullable("integer");
        var fields = properties.Select(property => property.Key).Skip(1).ToList();
        properties[FromLabel] = new JsonObject
        {
            ["type"] = "array",
            ["items"] = new JsonObject
            {
                ["type"] = "string",
                ["enum"] = new JsonArray([.. fields.Select(field => JsonValue.Create(field))]),
            },
        };
        return ObjectRequiringAll(properties);
    }

    public static JsonObject NullableCategory()
    {
        var category = Nullable("string");
        category["enum"] = new JsonArray([
            .. LabelAnswer.CategoryNames.Select(name => JsonValue.Create(name)),
            null,
        ]);
        return category;
    }

    public static JsonObject ObjectRequiringAll(JsonObject properties) =>
        new()
        {
            ["type"] = "object",
            ["properties"] = properties,
            ["required"] = new JsonArray([
                .. properties.Select(property => JsonValue.Create(property.Key)),
            ]),
        };

    // Flat values only: nested objects in a tool's input come back garbled now and then.
    public static JsonObject Nullable(string type) =>
        new() { ["type"] = new JsonArray(type, "null") };
}
