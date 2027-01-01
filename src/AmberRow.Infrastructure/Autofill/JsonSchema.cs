namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json.Nodes;

internal static class JsonSchema
{
    public static JsonObject Format(JsonObject schema) =>
        new() { ["type"] = "json_schema", ["schema"] = schema };

    public static JsonObject String() => new() { ["type"] = "string" };

    public static JsonObject Integer() => new() { ["type"] = "integer" };

    public static JsonObject Boolean() => new() { ["type"] = "boolean" };

    public static JsonObject OneOf(IEnumerable<string> values) =>
        new()
        {
            ["type"] = "string",
            ["enum"] = new JsonArray([.. values.Select(value => JsonValue.Create(value))]),
        };

    public static JsonObject ListOf(JsonObject items) =>
        new() { ["type"] = "array", ["items"] = items };

    public static JsonObject Object(params (string Name, JsonObject Schema)[] properties) =>
        new()
        {
            ["type"] = "object",
            ["properties"] = new JsonObject(
                properties.Select(property =>
                    KeyValuePair.Create(property.Name, (JsonNode?)property.Schema)
                )
            ),
            ["required"] = new JsonArray([
                .. properties.Select(property => JsonValue.Create(property.Name)),
            ]),
            ["additionalProperties"] = false,
        };
}
