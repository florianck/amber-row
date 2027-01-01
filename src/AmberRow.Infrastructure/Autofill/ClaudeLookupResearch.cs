namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.Logging;

internal sealed class ClaudeLookupResearch(
    HttpClient client,
    AnthropicOptions options,
    ILogger<ClaudeLookupResearch> logger
) : ILookupResearch
{
    public Task<JsonElement?> Ask(
        JsonObject request,
        TimeSpan timeLimit,
        Action<JsonElement> blockEnded,
        CancellationToken cancellationToken
    ) =>
        new ClaudeMessages(client, options, logger).SendStreaming(
            request,
            options.LookupModel,
            timeLimit,
            blockEnded,
            cancellationToken
        );
}
