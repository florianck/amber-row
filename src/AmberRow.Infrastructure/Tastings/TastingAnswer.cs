namespace AmberRow.Infrastructure.Tastings;

using System.Text.Json;
using System.Text.Json.Serialization;
using AmberRow.Domain.Tastings;

internal static class TastingAnswer
{
    private static readonly JsonSerializerOptions Strict = new(JsonSerializerDefaults.Web)
    {
        Converters =
        {
            new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false),
        },
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
    };

    // With any other stop reason than end_turn the text may not follow the schema.
    public static TastingSuggestion? Parse(
        JsonElement message,
        IReadOnlyDictionary<string, BottleOnOffer> refs
    )
    {
        if (StopReason(message) != "end_turn" || LastText(message) is not { } text)
        {
            return null;
        }

        try
        {
            var written = JsonSerializer.Deserialize<Written>(text, Strict);
            return written is null || written.Drams.Any(dram => dram is null)
                ? null
                : new TastingSuggestion(
                    written.Title,
                    written.Thread,
                    [
                        .. written.Drams.Select(dram => new SuggestedDram(
                            refs.GetValueOrDefault(dram.Ref)?.Id,
                            dram.Smoke,
                            dram.Richness,
                            dram.Story,
                            dram.Nose,
                            dram.Palate,
                            dram.Finish
                        )),
                    ]
                );
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public static string? StopReason(JsonElement message) => Text(message, "stop_reason");

    // Thinking blocks come before the answer.
    private static string? LastText(JsonElement message) =>
        message.ValueKind == JsonValueKind.Object
        && message.TryGetProperty("content", out var content)
        && content.ValueKind == JsonValueKind.Array
            ? content
                .EnumerateArray()
                .Where(block => Text(block, "type") == "text")
                .Select(block => Text(block, "text"))
                .LastOrDefault()
            : null;

    private static string? Text(JsonElement element, string property) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private sealed record Written(string Title, string Thread, IReadOnlyList<WrittenDram> Drams);

    private sealed record WrittenDram(
        string Ref,
        Smoke Smoke,
        Richness Richness,
        string Story,
        string Nose,
        string Palate,
        string Finish
    );
}
