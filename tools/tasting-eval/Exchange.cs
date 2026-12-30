namespace AmberRow.TastingEval;

using System.Text.Json;

internal sealed class Exchange
{
    private const decimal DollarsPerMillionInputTokens = 2;
    private const decimal DollarsPerMillionOutputTokens = 10;

    public int? Status { get; set; }

    public string Body { get; set; } = "";

    public int InputTokens => Number("usage", "input_tokens");

    public int OutputTokens => Number("usage", "output_tokens");

    public int ThinkingTokens => Number("usage", "output_tokens_details", "thinking_tokens");

    public string StopReason =>
        Find("stop_reason") is { ValueKind: JsonValueKind.String } reason
            ? reason.GetString() ?? "none"
            : "none";

    public decimal Dollars =>
        (
            (InputTokens * DollarsPerMillionInputTokens)
            + (OutputTokens * DollarsPerMillionOutputTokens)
        ) / 1_000_000;

    private int Number(params string[] path) =>
        Find(path) is { ValueKind: JsonValueKind.Number } number ? number.GetInt32() : 0;

    private JsonElement? Find(params string[] path)
    {
        if (Status != 200)
        {
            return null;
        }

        using var document = JsonDocument.Parse(Body);
        var element = document.RootElement;
        foreach (var name in path)
        {
            if (
                element.ValueKind != JsonValueKind.Object
                || !element.TryGetProperty(name, out element)
            )
            {
                return null;
            }
        }

        return element.Clone();
    }
}
