namespace AmberRow.Infrastructure.Tests.Autofill;

using System.Text;
using AmberRow.Application.Autofill;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Tests.Testing;
using static AmberRow.Infrastructure.Tests.Testing.LookupAnswers;

public sealed class ClaudeBottleLookupStreamTests
{
    private static readonly LabelFacts Facts = new("Lagavulin 16");

    private static readonly byte[] Start = FakeMessagesApi.Events(
        """{"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","content":[],"stop_reason":null,"usage":{"input_tokens":2000,"output_tokens":3}}}"""
    );

    private readonly BottleLookups lookups = new();

    private FakeMessagesApi Api => lookups.Api;

    [Fact]
    public async Task An_answer_arriving_in_pieces_is_put_together()
    {
        var bytes = FakeMessagesApi.Events(
            """{"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","content":[],"stop_reason":null,"usage":{"input_tokens":2000,"output_tokens":3}}}""",
            """{"type":"content_block_start","index":0,"content_block":{"type":"server_tool_use","id":"srvtoolu_1","name":"web_fetch","input":{}}}""",
            """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":""}}""",
            """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\"url\": \"https://www.whis"}}""",
            """{"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"ky.de/süd\"}"}}""",
            """{"type":"content_block_stop","index":0}""",
            """{"type":"ping"}""",
            """{"type":"some_future_event","index":0}""",
            """{"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}""",
            """{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"{\"found\":fal"}}""",
            """{"type":"content_block_delta","index":1,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location"}}}""",
            """{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"se,\"fields\":[],\"missing\":[]}"}}""",
            """{"type":"content_block_stop","index":1}""",
            """{"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":510}}""",
            """{"type":"message_stop"}"""
        );
        var insideTheUmlaut = Encoding.UTF8.GetString(bytes).IndexOf('ü', StringComparison.Ordinal);
        var split =
            Encoding.UTF8.GetByteCount(Encoding.UTF8.GetString(bytes)[..insideTheUmlaut]) + 1;
        Api.Streams(bytes[..11], bytes[11..split], bytes[split..]);

        var lookup = await lookups.LookUp(Facts);

        Assert.False(lookup.Found);
        Assert.Equal(new LookupReading(1, "whisky.de"), lookups.Steps[1]);
    }

    [Fact]
    public async Task The_setting_names_another_model()
    {
        lookups.Settings["Anthropic:LookupModel"] = "claude-haiku-test";
        Api.Streams(Researched(Fields(found: false)));

        await lookups.LookUp(Facts);

        Assert.Equal(
            "claude-haiku-test",
            Assert.Single(Api.Requests).GetProperty("model").GetString()
        );
    }

    [Fact]
    public async Task An_error_event_in_the_middle_fails_the_Lookup()
    {
        Api.Streams(
            Start,
            FakeMessagesApi.Events(
                """{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}"""
            )
        );

        await Fails();

        Assert.Contains(lookups.Logs, log =>
            log.Contains("overloaded_error", StringComparison.Ordinal)
        );
        Assert.Single(Api.Requests);
    }

    [Theory]
    [InlineData(FakeMessagesApi.Ending.Closed)]
    [InlineData(FakeMessagesApi.Ending.Cut)]
    public async Task A_connection_lost_before_message_stop_fails_the_Lookup(
        FakeMessagesApi.Ending ending
    )
    {
        Api.Streams(ending, Start);

        await Fails();
    }

    [Theory]
    [InlineData("data: {\"type\":\n\n")]
    [InlineData("data: {\"type\":\"content_block_stop\",\"index\":4}\n\n")]
    [InlineData("data: {\"type\":\"message_stop\"}\n\n")]
    public async Task A_broken_stream_fails_the_Lookup(string stream)
    {
        Api.Streams(Encoding.UTF8.GetBytes(stream));

        await Fails();
    }

    [Fact]
    public async Task Cancelling_stops_the_HTTP_call()
    {
        Api.Streams(FakeMessagesApi.Ending.Silent, Start);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            lookups.LookUp(Facts, cancelAfter: TimeSpan.FromMilliseconds(100))
        );
    }

    [Fact]
    public async Task A_Lookup_over_its_time_limit_fails()
    {
        lookups.Settings["Anthropic:LookupTimeout"] = "00:00:00.100";
        Api.Streams(FakeMessagesApi.Ending.Silent, Start);

        await Fails();

        Assert.Contains(lookups.Logs, log =>
            log.Contains("did not answer", StringComparison.Ordinal)
        );
    }

    [Theory]
    [InlineData(429)]
    [InlineData(529)]
    public async Task A_busy_Claude_is_asked_once_more_after_the_time_it_names(int status)
    {
        Api.Refuses(status, retryAfter: TimeSpan.FromSeconds(1));
        Api.Streams(Researched(Fields(found: false)));
        var started = TimeProvider.System.GetTimestamp();

        Assert.False((await lookups.LookUp(Facts)).Found);
        Assert.True(TimeProvider.System.GetElapsedTime(started) >= TimeSpan.FromSeconds(0.9));
        Assert.Equal(2, Api.Requests.Count);
        Assert.Equal(Api.Requests[0].GetRawText(), Api.Requests[1].GetRawText());
    }

    [Fact]
    public async Task A_Claude_that_is_busy_twice_fails_the_Lookup()
    {
        Api.Refuses(429, retryAfter: TimeSpan.Zero);
        Api.Refuses(429, retryAfter: TimeSpan.Zero);

        await Fails();

        Assert.Equal(2, Api.Requests.Count);
    }

    [Theory]
    [InlineData(16, 60)]
    [InlineData(5, 3)]
    [InlineData(null, 10)]
    public async Task A_wait_that_is_too_long_is_not_started(int? retryAfter, int limit)
    {
        lookups.Settings["Anthropic:LookupTimeout"] = TimeSpan.FromSeconds(limit).ToString();
        Api.Refuses(429, retryAfter is { } seconds ? TimeSpan.FromSeconds(seconds) : null);

        await Fails();

        Assert.Single(Api.Requests);
    }

    [Fact]
    public async Task Other_refusals_are_not_repeated()
    {
        Api.Refuses(500, retryAfter: TimeSpan.Zero);

        await Fails();

        Assert.Single(Api.Requests);
    }

    [Fact]
    public async Task Without_an_API_key_nothing_is_sent()
    {
        lookups.Settings["Anthropic:ApiKey"] = null;

        await Fails();

        Assert.Empty(Api.Requests);
    }

    [Fact]
    public async Task Tokens_duration_and_searches_are_logged_and_no_content()
    {
        Api.Streams(Researched(Fields(found: false), Text("a secret quote")));
        Api.Streams(Researched(Fields(found: false)));

        await lookups.LookUp(Facts);

        Assert.Contains(lookups.Logs, log =>
            log.Contains(
                "20000 input tokens, 900 output tokens and 2 searches",
                StringComparison.Ordinal
            )
        );
        Assert.All(lookups.Logs, log =>
        {
            Assert.DoesNotContain("secret", log, StringComparison.Ordinal);
            Assert.DoesNotContain(BottleLookups.ApiKey, log, StringComparison.Ordinal);
        });
    }

    private async Task Fails() =>
        Assert.Equal(AutofillErrors.LookupFailed, await lookups.Failure(Facts));
}
