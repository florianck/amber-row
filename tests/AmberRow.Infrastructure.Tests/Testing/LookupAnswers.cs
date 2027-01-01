namespace AmberRow.Infrastructure.Tests.Testing;

using System.Text.Json.Nodes;

// Recorded-style answers of the researcher and of the judge.
public static class LookupAnswers
{
    public const string Usage = """
        {"input_tokens":20000,"output_tokens":900,"server_tool_use":{"web_search_requests":2}}
        """;

    public static byte[] Researched(params string[] blocks) => Turn("end_turn", Usage, blocks);

    public static byte[] Turn(string stopReason, string usage, params string[] blocks) =>
        FakeMessagesApi.Message(stopReason, usage.Trim(), blocks);

    public static byte[] Judged(params (string Field, int Parts)[] fields) =>
        Researched(
            Text(
                new JsonObject
                {
                    ["fields"] = new JsonArray([
                        .. fields.Select(field => Verdict(field.Field, "producer", field.Parts)),
                    ]),
                }.ToJsonString()
            )
        );

    // Every part is said by the field's first quote.
    public static JsonObject Verdict(string field, string kind, int parts = 1) =>
        new()
        {
            ["field"] = field,
            ["quotes"] = new JsonArray(new JsonObject { ["quote"] = 0, ["kind"] = kind }),
            ["parts"] = new JsonArray([
                .. Enumerable
                    .Range(0, parts)
                    .Select(part => new JsonObject
                    {
                        ["part"] = part,
                        ["quotes"] = new JsonArray(0),
                    }),
            ]),
            ["reason"] = "",
        };

    public static string Text(string text) =>
        new JsonObject { ["type"] = "text", ["text"] = text }.ToJsonString();

    public static string Fields(params JsonObject[] fields) => Fields(found: true, fields);

    public static string Fields(bool found, params JsonObject[] fields) =>
        Text(
            new JsonObject
            {
                ["found"] = found,
                ["fields"] = new JsonArray([.. fields.Select(field => field.DeepClone())]),
                ["missing"] = new JsonArray(),
            }.ToJsonString()
        );

    public static JsonObject Field(string field, string value, string address, string quote) =>
        new()
        {
            ["field"] = field,
            ["value"] = value,
            ["evidence"] = new JsonArray(new JsonObject { ["url"] = address, ["quote"] = quote }),
        };

    public static string Fetching(string id, string address) =>
        new JsonObject
        {
            ["type"] = "server_tool_use",
            ["id"] = id,
            ["name"] = "web_fetch",
            ["input"] = new JsonObject { ["url"] = address },
        }.ToJsonString();

    public static string Page(string id, string address, string text) =>
        new JsonObject
        {
            ["type"] = "web_fetch_tool_result",
            ["tool_use_id"] = id,
            ["content"] = new JsonObject
            {
                ["type"] = "web_fetch_result",
                ["url"] = address,
                ["content"] = new JsonObject
                {
                    ["type"] = "document",
                    ["title"] = "Ardbeg Ten",
                    ["source"] = new JsonObject
                    {
                        ["type"] = "text",
                        ["media_type"] = "text/plain",
                        ["data"] = text,
                    },
                },
            },
        }.ToJsonString();

    public static string PageError(string id, string code) =>
        new JsonObject
        {
            ["type"] = "web_fetch_tool_result",
            ["tool_use_id"] = id,
            ["content"] = new JsonObject
            {
                ["type"] = "web_fetch_tool_result_error",
                ["error_code"] = code,
            },
        }.ToJsonString();

    public static string Results(params string[] addresses) =>
        new JsonObject
        {
            ["type"] = "web_search_tool_result",
            ["tool_use_id"] = "srvtoolu_search",
            ["content"] = new JsonArray([
                .. addresses.Select(address => new JsonObject
                {
                    ["type"] = "web_search_result",
                    ["url"] = address,
                    ["title"] = "A result",
                }),
            ]),
        }.ToJsonString();
}
