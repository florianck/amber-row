namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Claude;

internal sealed class ClaudeTurn(IReadOnlyList<JsonElement> blocks)
{
    public string Text => blocks.LastOrDefault(block => block.Text("type") == "text").Text("text");

    public IReadOnlyList<OpenedPage> Pages
    {
        get
        {
            var asked = blocks
                .Where(block => block.Text("type") == "server_tool_use")
                .DistinctBy(block => block.Text("id"), StringComparer.Ordinal)
                .ToDictionary(
                    block => block.Text("id"),
                    block => block.Property("input").Text("url"),
                    StringComparer.Ordinal
                );
            return
            [
                .. blocks
                    .Where(block => block.Text("type") == "web_fetch_tool_result")
                    .Select(block => Page(block, asked)),
            ];
        }
    }

    public IReadOnlyList<string> SearchResults =>
        [
            .. blocks
                .Where(block => block.Text("type") == "web_search_tool_result")
                .SelectMany(block => block.Property("content").Items())
                .Select(result => result.Text("url"))
                .Where(url => url.Length > 0),
        ];

    public LookupAnswer? Answer
    {
        get
        {
            try
            {
                using var answer = JsonDocument.Parse(Text);
                var found = answer.RootElement.Property("found");
                return found.ValueKind is JsonValueKind.True or JsonValueKind.False
                    ? new LookupAnswer(
                        found.GetBoolean(),
                        [.. answer.RootElement.Property("fields").Items().SelectMany(Claims)]
                    )
                    : null;
            }
            catch (JsonException)
            {
                return null;
            }
        }
    }

    private static OpenedPage Page(JsonElement block, Dictionary<string, string> asked)
    {
        var result = block.Property("content");
        var document = result.Property("content");
        var source = document.Property("source");
        var final = result.Text("url");
        return new OpenedPage(
            asked.GetValueOrDefault(block.Text("tool_use_id")) is { Length: > 0 } address
                ? address
                : final,
            final,
            document.Text("title"),
            source.Text("type") == "text" ? source.Text("data") : ""
        );
    }

    private static IEnumerable<Claim> Claims(JsonElement given)
    {
        if (LookupPrompt.FieldNamed(given.Text("field")) is not { } field)
        {
            yield break;
        }

        var value = given.Text("value");
        yield return new Claim(
            field,
            field == LookupField.AgeInYears
            && value.Equals("none", StringComparison.OrdinalIgnoreCase)
                ? null
                : value,
            [
                .. given
                    .Property("evidence")
                    .Items()
                    .Select(one => new Evidence(one.Text("url"), one.Text("quote"))),
            ]
        );
    }
}
