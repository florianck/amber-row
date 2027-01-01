namespace AmberRow.Application.Autofill;

using System.Text.Json;
using System.Text.Json.Nodes;

public interface ILookupResearch
{
    // Request and answer are the Messages API's own JSON: a paused turn has to go back exactly as it came. No answer
    // means that Claude gave none; the reason is logged by the adapter.
    Task<JsonElement?> Ask(
        JsonObject request,
        TimeSpan timeLimit,
        Action<JsonElement> blockEnded,
        CancellationToken cancellationToken
    );
}
