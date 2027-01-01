namespace AmberRow.Infrastructure.Tests.Autofill;

using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Infrastructure.Tests.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class ClaudeLookupResearchTests
{
    private const string ApiKey = "sk-ant-test-key";
    private const string Model = "claude-haiku-test";

    private const string Start = """
        {"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","model":"claude-haiku-test","content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":2000,"cache_read_input_tokens":7,"output_tokens":3}}}
        """;

    private const string Delta = """
        {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"input_tokens":10682,"output_tokens":510,"server_tool_use":{"web_search_requests":2,"web_fetch_requests":1}}}
        """;

    private const string Stop = """{"type":"message_stop"}""";

    private readonly FakeMessagesApi api = new();
    private readonly List<string> logs = [];
    private readonly List<JsonElement> ended = [];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_streamed_answer_comes_back_as_the_whole_message_with_the_summed_usage()
    {
        var bytes = FakeMessagesApi.Events(
            Start,
            """{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}""",
            """{"type":"ping"}""",
            """{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"{\"region\":\"Sp"}}""",
            """{"type":"some_future_event","index":0}""",
            """{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"eyside – Süd\"}"}}""",
            """{"type":"content_block_stop","index":0}""",
            Delta,
            Stop
        );
        var insideTheUmlaut = Encoding.UTF8.GetString(bytes).IndexOf('ü', StringComparison.Ordinal);
        var split =
            Encoding.UTF8.GetByteCount(Encoding.UTF8.GetString(bytes)[..insideTheUmlaut]) + 1;
        api.Streams(bytes[..11], bytes[11..split], bytes[split..]);

        var message = await Stream();

        AssertJson(
            """
            {"id":"msg_1","type":"message","role":"assistant","model":"claude-haiku-test",
             "content":[{"type":"text","text":"{\"region\":\"Speyside – Süd\"}"}],
             "stop_reason":"end_turn","stop_sequence":null,
             "usage":{"input_tokens":10682,"cache_read_input_tokens":7,"output_tokens":510,
                      "server_tool_use":{"web_search_requests":2,"web_fetch_requests":1}}}
            """,
            message
        );
    }

    [Fact]
    public async Task The_request_asks_for_a_stream_from_the_chosen_model()
    {
        api.Streams(FakeMessagesApi.Events(Start, Delta, Stop));

        await Stream();

        var request = Assert.Single(api.Requests);
        AssertJson("""{"max_tokens":8000,"model":"claude-haiku-test","stream":true}""", request);
    }

    [Fact]
    public async Task Each_block_is_reported_as_it_ends_with_the_tool_input_put_together()
    {
        const string SearchResult = """
            {"type":"web_search_tool_result","tool_use_id":"srvtoolu_1","content":[{"type":"web_search_result","url":"https://whisky.de/a","title":"A","encrypted_content":"Ev0D","page_age":null}]}
            """;
        const string FetchResult = """
            {"type":"web_fetch_tool_result","tool_use_id":"srvtoolu_2","content":{"type":"web_fetch_result","url":"https://whisky.de/a","content":{"type":"document","source":{"type":"text","media_type":"text/plain","data":"Nose: peat"}},"retrieved_at":"2027-01-01T10:00:00Z"}}
            """;
        api.Streams(
            FakeMessagesApi.Events(
                Start,
                """{"type":"content_block_start","index":0,"content_block":{"type":"server_tool_use","id":"srvtoolu_1","name":"web_search","input":{}}}""",
                """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":""}}""",
                """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\"que"}}""",
                """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"ry\": \"Lagavulin\"}"}}""",
                """{"type":"content_block_stop","index":0}""",
                Started(1, SearchResult),
                """{"type":"content_block_stop","index":1}""",
                """{"type":"content_block_start","index":2,"content_block":{"type":"server_tool_use","id":"srvtoolu_2","name":"web_fetch"}}""",
                """{"type":"content_block_stop","index":2}""",
                Started(3, FetchResult),
                """{"type":"content_block_stop","index":3}""",
                Delta,
                Stop
            )
        );

        var message = await Stream();

        string[] blocks =
        [
            """{"type":"server_tool_use","id":"srvtoolu_1","name":"web_search","input":{"query":"Lagavulin"}}""",
            SearchResult,
            """{"type":"server_tool_use","id":"srvtoolu_2","name":"web_fetch","input":{}}""",
            FetchResult,
        ];
        Assert.Equal(blocks.Length, ended.Count);
        Assert.All(blocks.Zip(ended), pair => AssertJson(pair.First, pair.Second));
        AssertJson($"[{string.Join(',', blocks)}]", Content(message));
    }

    [Fact]
    public async Task Thinking_citations_and_unknown_blocks_are_kept_to_be_sent_back()
    {
        api.Streams(
            FakeMessagesApi.Events(
                Start,
                """{"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":"","signature":""}}""",
                """{"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Islay."}}""",
                """{"type":"content_block_delta","index":0,"delta":{"type":"signature_delta","signature":"EqQB"}}""",
                """{"type":"content_block_stop","index":0}""",
                """{"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}""",
                """{"type":"content_block_delta","index":1,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location","url":"https://whisky.de/a"}}}""",
                """{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Peat."}}""",
                """{"type":"content_block_stop","index":1}""",
                """{"type":"content_block_start","index":2,"content_block":{"type":"future_block","payload":{"a":1.50}}}""",
                """{"type":"content_block_stop","index":2}""",
                """{"type":"message_delta","delta":{"stop_reason":"pause_turn","stop_sequence":null},"usage":{"output_tokens":9}}""",
                Stop
            )
        );

        var message = await Stream();

        AssertJson(
            """
            [{"type":"thinking","thinking":"Islay.","signature":"EqQB"},
             {"type":"text","text":"Peat.","citations":[{"type":"web_search_result_location","url":"https://whisky.de/a"}]},
             {"type":"future_block","payload":{"a":1.50}}]
            """,
            Content(message)
        );
        Assert.Equal("pause_turn", message?.GetProperty("stop_reason").GetString());
    }

    [Fact]
    public async Task An_error_event_in_the_middle_fails_the_call()
    {
        api.Streams(
            FakeMessagesApi.Events(
                Start,
                """{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}""",
                Delta,
                Stop
            )
        );

        Assert.Null(await Stream());
        Assert.Contains(logs, log => log.Contains("overloaded_error", StringComparison.Ordinal));
        Assert.Single(api.Requests);
    }

    [Theory]
    [InlineData(FakeMessagesApi.Ending.Closed)]
    [InlineData(FakeMessagesApi.Ending.Cut)]
    public async Task A_connection_lost_before_message_stop_fails_the_call(
        FakeMessagesApi.Ending ending
    )
    {
        api.Streams(ending, FakeMessagesApi.Events(Start, Delta));

        Assert.Null(await Stream());
    }

    [Theory]
    [InlineData("data: {\"type\":\n\n")]
    [InlineData("data: {\"type\":\"content_block_stop\",\"index\":4}\n\n")]
    [InlineData("data: {\"type\":\"message_stop\"}\n\n")]
    public async Task A_broken_stream_fails_the_call(string stream)
    {
        api.Streams(Encoding.UTF8.GetBytes(stream));

        Assert.Null(await Stream());
    }

    [Fact]
    public async Task Cancelling_stops_a_stream()
    {
        api.Streams(FakeMessagesApi.Ending.Silent, FakeMessagesApi.Events(Start));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            Stream(cancelAfter: TimeSpan.FromMilliseconds(100))
        );
    }

    [Fact]
    public async Task A_stream_over_the_time_limit_fails_the_call()
    {
        api.Streams(FakeMessagesApi.Ending.Silent, FakeMessagesApi.Events(Start));

        Assert.Null(await Stream(timeLimit: TimeSpan.FromMilliseconds(100)));
        Assert.Contains(logs, log => log.Contains("did not answer", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData(429)]
    [InlineData(529)]
    public async Task A_busy_Claude_is_asked_once_more_after_the_time_it_names(int status)
    {
        api.Refuses(status, retryAfter: TimeSpan.FromSeconds(1));
        api.Streams(FakeMessagesApi.Events(Start, Delta, Stop));
        var started = TimeProvider.System.GetTimestamp();

        Assert.NotNull(await Stream());
        Assert.True(TimeProvider.System.GetElapsedTime(started) >= TimeSpan.FromSeconds(0.9));
        Assert.Equal(2, api.Requests.Count);
        AssertJson(api.Requests[0].GetRawText(), api.Requests[1]);
    }

    [Fact]
    public async Task A_Claude_that_is_busy_twice_fails_the_call()
    {
        api.Refuses(429, retryAfter: TimeSpan.Zero);
        api.Refuses(429, retryAfter: TimeSpan.Zero);

        Assert.Null(await Stream());
        Assert.Equal(2, api.Requests.Count);
    }

    [Theory]
    [InlineData(16, 60)]
    [InlineData(5, 3)]
    [InlineData(null, 10)]
    public async Task A_wait_that_is_too_long_is_not_started(int? retryAfter, int limit)
    {
        api.Refuses(429, retryAfter is { } seconds ? TimeSpan.FromSeconds(seconds) : null);

        Assert.Null(await Stream(timeLimit: TimeSpan.FromSeconds(limit)));
        Assert.Single(api.Requests);
    }

    [Fact]
    public async Task Other_refusals_are_not_repeated()
    {
        api.Refuses(500, retryAfter: TimeSpan.Zero);

        Assert.Null(await Stream());
        Assert.Single(api.Requests);
    }

    [Fact]
    public async Task Without_an_API_key_nothing_is_sent()
    {
        Assert.Null(await Stream(apiKey: null));
        Assert.Empty(api.Requests);
    }

    [Fact]
    public async Task Tokens_duration_and_searches_are_logged_and_no_content()
    {
        api.Streams(
            FakeMessagesApi.Events(
                Start,
                """{"type":"content_block_start","index":0,"content_block":{"type":"text","text":"a secret quote"}}""",
                """{"type":"content_block_stop","index":0}""",
                Delta,
                Stop
            )
        );

        await Stream();

        var log = Assert.Single(logs);
        Assert.Contains(
            "10682 input tokens, 510 output tokens and 2 searches",
            log,
            StringComparison.Ordinal
        );
        Assert.DoesNotContain("secret", log, StringComparison.Ordinal);
        Assert.DoesNotContain(ApiKey, log, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_Lookup_asks_Haiku_unless_the_setting_names_another_model()
    {
        api.Streams(FakeMessagesApi.Events(Start, Delta, Stop));

        await Stream(model: null);

        Assert.Equal(
            "claude-haiku-5-5",
            Assert.Single(api.Requests).GetProperty("model").GetString()
        );
    }

    private async Task<JsonElement?> Stream(
        TimeSpan? timeLimit = null,
        string? apiKey = ApiKey,
        string? model = Model,
        TimeSpan? cancelAfter = null
    )
    {
        using var cancel = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        cancel.CancelAfter(cancelAfter ?? Timeout.InfiniteTimeSpan);
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(
                new Dictionary<string, string?>(StringComparer.Ordinal)
                {
                    ["ConnectionStrings:AmberRow"] = "Host=unused",
                    ["Anthropic:ApiKey"] = apiKey,
                }
            )
            .AddInMemoryCollection(
                model is null
                    ? []
                    : [new KeyValuePair<string, string?>("Anthropic:LookupModel", model)]
            )
            .Build();
        var registrations = new ServiceCollection()
            .AddLogging(logging => logging.AddProvider(new Collecting(logs)))
            .AddInfrastructure(configuration);
        registrations.ConfigureHttpClientDefaults(client =>
            client.ConfigurePrimaryHttpMessageHandler(() => new Untouched(api)).RemoveAllLoggers()
        );
        await using var services = registrations.BuildServiceProvider();
        return await services
            .GetRequiredService<ILookupResearch>()
            .Ask(
                new JsonObject { ["max_tokens"] = 8000 },
                timeLimit ?? TimeSpan.FromSeconds(30),
                ended.Add,
                cancel.Token
            );
    }

    private static string Started(int index, string block) =>
        $$"""{"type":"content_block_start","index":{{index}},"content_block":{{block.Trim()}}}""";

    private static JsonElement? Content(JsonElement? message) => message?.GetProperty("content");

    private static void AssertJson(string expected, JsonElement? actual)
    {
        Assert.NotNull(actual);
        Assert.True(
            JsonNode.DeepEquals(
                JsonNode.Parse(expected),
                JsonNode.Parse(actual.Value.GetRawText())
            ),
            $"Expected {expected}, got {actual.Value.GetRawText()}"
        );
    }

    // The factory disposes the handlers it builds, and the fake outlives them.
    private sealed class Untouched(FakeMessagesApi fake) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken
        ) => fake.Answer(request, cancellationToken);
    }

    private sealed class Collecting(List<string> lines) : ILoggerProvider, ILogger
    {
        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter
        ) => lines.Add(formatter(state, exception));

        public void Dispose() { }
    }
}
