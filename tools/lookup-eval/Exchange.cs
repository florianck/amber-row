namespace AmberRow.LookupEval;

using System.Text.Json;
using System.Text.Json.Nodes;

// One call of Claude, as it went over the wire.
internal sealed class Exchange(string request)
{
    private const decimal Million = 1_000_000;
    private const int LongPromptAbove = 100_000;

    public JsonObject Asked { get; } = JsonNode.Parse(request)?.AsObject() ?? [];

    public string Received { get; set; } = "";

    public int Status { get; set; }

    public double Seconds { get; set; }

    public bool IsResearch =>
        Asked["tools"]?.ToJsonString().Contains("web_search", StringComparison.Ordinal) == true;

    private bool IsHaiku =>
        Asked["model"]?.ToString().Contains("haiku", StringComparison.Ordinal) == true;

    public decimal AtMost =>
        (IsResearch, IsHaiku) switch
        {
            (true, _) => 0.30m,
            (_, true) => 0.03m,
            _ => 0.06m,
        };

    private IEnumerable<JsonObject> Events =>
        Received
            .Split('\n')
            .Where(line => line.StartsWith("data:", StringComparison.Ordinal))
            .Select(line => Parsed(line[5..]))
            .OfType<JsonObject>();

    private bool IsStream => Asked["stream"]?.GetValue<bool>() == true;

    private static JsonObject? Parsed(string json)
    {
        try
        {
            return JsonNode.Parse(json) as JsonObject;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private JsonObject Usage
    {
        get
        {
            if (!IsStream)
            {
                return Parsed(Received)?["usage"] as JsonObject ?? [];
            }

            var usage = new JsonObject();
            foreach (var one in Events)
            {
                var stated = (one["usage"] ?? one["message"]?["usage"]) as JsonObject;
                foreach (var (name, value) in stated ?? [])
                {
                    if (value is not null)
                    {
                        usage[name] = value.DeepClone();
                    }
                }
            }

            return usage;
        }
    }

    // Null when Claude gave no complete answer, whose price nobody knows.
    public decimal? Dollars
    {
        get
        {
            var complete =
                Status == 200
                && (!IsStream || Events.Any(one => one["type"]?.ToString() == "message_stop"));
            var usage = Usage;
            if (!complete || usage.Count == 0)
            {
                return null;
            }

            var input = Count(usage["input_tokens"]);
            var written = Count(usage["cache_creation_input_tokens"]);
            var read = Count(usage["cache_read_input_tokens"]);
            var (inputPrice, outputPrice) = IsHaiku ? (0.1m, 0.5m) : (2m, 10m);
            var factor = IsHaiku && input + written + read > LongPromptAbove ? 5 : 1;
            var tokens =
                ((input + (written * 1.25m) + (read * 0.1m)) * inputPrice)
                + (Count(usage["output_tokens"]) * outputPrice);
            return (tokens * factor / Million)
                + (Count(usage["server_tool_use"]?["web_search_requests"]) * 0.01m);
        }
    }

    private static decimal Count(JsonNode? number) =>
        number is JsonValue value && value.TryGetValue<decimal>(out var count) ? count : 0;

    public int PagesOpened =>
        Events.Count(one => one["content_block"]?["type"]?.ToString() == "web_fetch_tool_result");

    public string Text =>
        string.Concat(
            Events
                .Where(one => one["delta"]?["type"]?.ToString() == "text_delta")
                .Select(one => one["delta"]?["text"]?.ToString())
        );

    // What a tool call without streaming recorded, which is how the scan answers.
    public JsonObject ToolInput =>
        Parsed(Received)
            ?["content"]?.AsArray()
            .FirstOrDefault(block => block?["type"]?.ToString() == "tool_use")
            ?["input"] as JsonObject
        ?? [];
}
