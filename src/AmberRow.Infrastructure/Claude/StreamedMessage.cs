namespace AmberRow.Infrastructure.Claude;

using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

// The events of https://platform.claude.com/docs/en/build-with-claude/streaming.
internal sealed class StreamedMessage
{
    private readonly StringBuilder fragments = new();
    private JsonObject? message;
    private JsonObject? open;

    public JsonElement Whole() => JsonSerializer.SerializeToElement(Started());

    // Returns the content block that this event ends.
    public JsonElement? Apply(JsonObject @event)
    {
        switch (Text(@event["type"]))
        {
            case "message_start":
                message = Object(@event["message"]?.DeepClone());
                return null;
            case "content_block_start":
                open = Object(@event["content_block"]?.DeepClone());
                Content().Add((JsonNode)open);
                fragments.Clear();
                return null;
            case "content_block_delta":
                Append(Open(), Object(@event["delta"]));
                return null;
            case "content_block_stop":
                var block = Open();
                Close(block);
                open = null;
                return JsonSerializer.SerializeToElement(block);
            case "message_delta":
                Merge(Started(), @event["delta"] as JsonObject);
                // The counts of a message_delta are totals, not increments.
                Merge(Object(Started()["usage"]), @event["usage"] as JsonObject);
                return null;
            default:
                return null;
        }
    }

    private void Append(JsonObject block, JsonObject delta)
    {
        switch (Text(delta["type"]))
        {
            case "text_delta":
                fragments.Append(Text(delta["text"]));
                break;
            case "input_json_delta":
                fragments.Append(Text(delta["partial_json"]));
                break;
            case "thinking_delta":
                fragments.Append(Text(delta["thinking"]));
                break;
            case "signature_delta":
                block["signature"] = Text(delta["signature"]);
                break;
            case "citations_delta":
                if (block["citations"] is not JsonArray citations)
                {
                    block["citations"] = citations = [];
                }

                citations.Add(delta["citation"]?.DeepClone());
                break;
            default:
                break;
        }
    }

    private void Close(JsonObject block)
    {
        var type = Text(block["type"]);
        if (type is "text" or "thinking")
        {
            block[type] = Text(block[type]) + fragments;
        }
        else if (type is "server_tool_use" or "tool_use")
        {
            block["input"] =
                fragments.Length > 0
                    ? JsonNode.Parse(fragments.ToString())
                    : block["input"]?.DeepClone() ?? new JsonObject();
        }
    }

    private JsonObject Started() => Object(message);

    private JsonObject Open() => Object(open);

    private JsonArray Content() =>
        Started()["content"] as JsonArray ?? throw new JsonException("The message has no content.");

    private static void Merge(JsonObject target, JsonObject? changes)
    {
        foreach (var (name, value) in changes ?? [])
        {
            target[name] = value?.DeepClone();
        }
    }

    private static JsonObject Object(JsonNode? node) =>
        node as JsonObject ?? throw new JsonException("An event lacks an object.");

    private static string Text(JsonNode? node) =>
        node is JsonValue value && value.TryGetValue<string>(out var text)
            ? text
            : throw new JsonException("An event lacks a text.");
}
