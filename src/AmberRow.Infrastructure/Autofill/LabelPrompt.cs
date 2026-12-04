namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json.Nodes;

internal static class LabelPrompt
{
    public const string Tool = "record_bottle";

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
        You read the label of a bottle of spirits from one photo and fill in the form of a home bar app.
        Always answer by calling the tool record_bottle, and only with it.
        Use only what the photo shows and what you know yourself; you cannot search the web.
        If several bottles are visible, describe only the bottle in front or in the centre.
        If the photo shows no bottle of spirits, set spiritRecognised to false and every value to null.
        For every field give its value and its source: "label" when the photo shows it, "model-knowledge" when you know it although the label does not show it.
        Give null as the value of a field you do not know. Never invent an age, strength or volume you can neither read nor know.
        Write style, description, nose, palate and finish in German. Keep proper names such as name, producer and region as written on the label.
        name is the bottling's name as a guest would order it, e.g. "Lagavulin 16". country is the ISO 3166-1 alpha-2 code of the country it was made in.
        alcoholByVolume is in percent, volumeInMillilitres in millilitres, ageInYears in whole years.
        description is two or three sentences for a drinks menu; nose, palate and finish are a few words each.
        """;

    public const string Request = "Fill in the form for the bottle on this photo.";

    public static JsonObject InputSchema()
    {
        var properties = new JsonObject
        {
            ["spiritRecognised"] = new JsonObject { ["type"] = "boolean" },
        };
        foreach (var text in TextFields)
        {
            properties[text] = Field(new JsonArray("string", "null"));
        }

        properties["country"] = Field(new JsonArray("string", "null"));
        properties["spiritCategory"] = Field(
            new JsonArray("string", "null"),
            new JsonArray([
                .. LabelAnswer.CategoryNames.Select(category => JsonValue.Create(category)),
                null,
            ])
        );
        properties["ageInYears"] = Field(new JsonArray("integer", "null"));
        properties["alcoholByVolume"] = Field(new JsonArray("number", "null"));
        properties["volumeInMillilitres"] = Field(new JsonArray("integer", "null"));
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = properties,
            ["required"] = new JsonArray([
                .. properties.Select(property => JsonValue.Create(property.Key)),
            ]),
        };
    }

    private static JsonObject Field(JsonArray types, JsonArray? allowed = null)
    {
        var value = new JsonObject { ["type"] = types };
        if (allowed is not null)
        {
            value["enum"] = allowed;
        }

        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = new JsonObject
            {
                ["value"] = value,
                ["source"] = new JsonObject
                {
                    ["type"] = "string",
                    ["enum"] = new JsonArray("label", "model-knowledge"),
                },
            },
            ["required"] = new JsonArray("value", "source"),
        };
    }
}
