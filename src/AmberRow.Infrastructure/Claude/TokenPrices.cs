namespace AmberRow.Infrastructure.Claude;

using System.Text.Json;

// https://docs.anthropic.com/en/docs/about-claude/pricing, in US dollars.
internal sealed record TokenPrices(
    decimal InputPerMillion,
    decimal OutputPerMillion,
    decimal PerSearch
)
{
    private const decimal Million = 1_000_000;
    private const decimal CacheWrite = 1.25m;
    private const decimal CacheRead = 0.1m;

    public required int LongPromptAbove { get; init; }

    public required decimal LongPromptFactor { get; init; }

    // The usage sums every step of the server's tool loop, so the long-prompt price makes this an upper bound.
    public decimal UpperBoundOf(JsonElement message)
    {
        var usage = message.Property("usage");
        var input = usage.Number("input_tokens");
        var written = usage.Number("cache_creation_input_tokens");
        var read = usage.Number("cache_read_input_tokens");
        var factor = input + written + read > LongPromptAbove ? LongPromptFactor : 1;
        var tokens =
            ((input + (written * CacheWrite) + (read * CacheRead)) * InputPerMillion)
            + (usage.Number("output_tokens") * OutputPerMillion);
        var searches = usage.Property("server_tool_use").Number("web_search_requests");
        return (tokens * factor / Million) + (searches * PerSearch);
    }
}
