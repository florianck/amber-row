namespace AmberRow.Infrastructure.Autofill;

using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.Logging;

internal sealed class LookupSession(
    HttpClient client,
    AnthropicOptions options,
    ILogger logger,
    CancellationToken cancellationToken
)
{
    private const int MaximumResumes = 3;

    private readonly long started = Stopwatch.GetTimestamp();

    public decimal UpperBoundCost { get; private set; }

    public TimeSpan TimeLeft => options.LookupTimeout - Stopwatch.GetElapsedTime(started);

    public async Task<IReadOnlyList<JsonElement>?> Ask(
        JsonObject request,
        Action<JsonElement> blockEnded
    )
    {
        var blocks = new List<JsonElement>();
        var messages = request["messages"]?.AsArray() ?? [];
        var resumes = 0;
        while (true)
        {
            var timeLimit = TimeLeft;
            if (timeLimit <= TimeSpan.Zero)
            {
                return null;
            }

            var answer = await new ClaudeMessages(client, options, logger).SendStreaming(
                request,
                options.LookupModel,
                timeLimit,
                blockEnded,
                cancellationToken
            );
            if (answer is not { } message)
            {
                return null;
            }

            UpperBoundCost += options.LookupPrices.UpperBoundOf(message);
            var content = message.Property("content");
            blocks.AddRange(content.Items());
            if (message.Text("stop_reason") != "pause_turn" || resumes++ == MaximumResumes)
            {
                return blocks;
            }

            messages.Add(
                (JsonNode)
                    new JsonObject
                    {
                        ["role"] = "assistant",
                        ["content"] = JsonArray.Create(content),
                    }
            );
        }
    }
}
