namespace AmberRow.LookupEval;

using System.Net;
using System.Text;
using System.Text.Json.Nodes;

// Answers the research in Claude's place with a planted page, so that only the judge is asked.
internal sealed class PlantedResearch : DelegatingHandler
{
    private static readonly AsyncLocal<Plant?> Current = new();

    public static void Place(Excerpt? excerpt) =>
        Current.Value = excerpt is null ? null : new Plant(excerpt);

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    )
    {
        if (
            Current.Value is not { } plant
            || request.Content is null
            || !new Exchange(await request.Content.ReadAsStringAsync(cancellationToken)).IsResearch
        )
        {
            return await base.SendAsync(request, cancellationToken);
        }

        var first = !plant.Used;
        plant.Used = true;
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                first ? Found(plant.Excerpt) : Message(Text([])),
                Encoding.UTF8,
                "text/event-stream"
            ),
        };
    }

    private static string Found(Excerpt excerpt) =>
        Message(
            new JsonObject
            {
                ["type"] = "web_fetch_tool_result",
                ["tool_use_id"] = "planted",
                ["content"] = new JsonObject
                {
                    ["type"] = "web_fetch_result",
                    ["url"] = excerpt.Url,
                    ["content"] = new JsonObject
                    {
                        ["type"] = "document",
                        ["title"] = excerpt.Title,
                        ["source"] = new JsonObject
                        {
                            ["type"] = "text",
                            ["media_type"] = "text/plain",
                            ["data"] = excerpt.Text,
                        },
                    },
                },
            },
            Text([
                new JsonObject
                {
                    ["field"] = excerpt.Field,
                    ["value"] = excerpt.Value,
                    ["evidence"] = new JsonArray(
                        new JsonObject { ["url"] = excerpt.Url, ["quote"] = excerpt.Quote }
                    ),
                },
            ])
        );

    private static JsonObject Text(JsonArray fields) =>
        new()
        {
            ["type"] = "text",
            ["text"] = new JsonObject
            {
                ["found"] = true,
                ["fields"] = fields,
                ["missing"] = new JsonArray(),
            }.ToJsonString(),
        };

    private static string Message(params JsonObject[] blocks)
    {
        var events = new List<JsonObject>
        {
            new()
            {
                ["type"] = "message_start",
                ["message"] = new JsonObject
                {
                    ["content"] = new JsonArray(),
                    ["usage"] = new JsonObject(),
                },
            },
        };
        foreach (var (index, block) in blocks.Index())
        {
            events.Add(
                new()
                {
                    ["type"] = "content_block_start",
                    ["index"] = index,
                    ["content_block"] = block,
                }
            );
            events.Add(new() { ["type"] = "content_block_stop", ["index"] = index });
        }

        events.Add(
            new()
            {
                ["type"] = "message_delta",
                ["delta"] = new JsonObject { ["stop_reason"] = "end_turn" },
                ["usage"] = new JsonObject(),
            }
        );
        events.Add(new() { ["type"] = "message_stop" });
        return string.Concat(events.Select(one => $"data: {one.ToJsonString()}\n\n"));
    }

    private sealed class Plant(Excerpt excerpt)
    {
        public Excerpt Excerpt => excerpt;

        public bool Used { get; set; }
    }
}
