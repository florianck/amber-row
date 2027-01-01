namespace AmberRow.Infrastructure.Tests.Autofill;

using AmberRow.Application.Autofill;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Tests.Testing;
using static AmberRow.Infrastructure.Tests.Testing.ArdbegTen;
using static AmberRow.Infrastructure.Tests.Testing.LookupAnswers;

public sealed class ClaudeBottleLookupSecondRoundTests
{
    private readonly BottleLookups lookups = new();

    private FakeMessagesApi Api => lookups.Api;

    [Fact]
    public async Task A_second_round_fills_what_the_first_left_open()
    {
        const string Shop = "https://www.whisky.de/ardbeg";
        Api.Streams(
            Researched(
                Results(Shop, "https://ebay.de/item"),
                Fetching("srvtoolu_1", Url),
                Page("srvtoolu_1", Url, PageText),
                Fields(Nose(), Palate(), Finish())
            )
        );
        Api.Streams(Judged(("nose", 2), ("palate", 2), ("finish", 2)));
        Api.Streams(
            Researched(
                Fetching("srvtoolu_2", Shop),
                Page("srvtoolu_2", Shop, PageText),
                Fields(Field("description", "Er reift in Ex-Bourbon-Fässern.", Shop, Casks))
            )
        );
        Api.Streams(Judged(("description", 1)));

        var lookup = await lookups.LookUp(Labelled);

        Assert.Equal("Er reift in Ex-Bourbon-Fässern.", lookup.Values.Description?.Value);
        Assert.Equal("Torfrauch, Zitrone", lookup.Values.Nose?.Value);
        Assert.Equal(
            [(1, 3), (2, 2)],
            Api.Requests.Where(request => request.TryGetProperty("tools", out _))
                .Select(
                    (request, index) =>
                        (
                            index + 1,
                            request.GetProperty("tools")[0].GetProperty("max_uses").GetInt32()
                        )
                )
        );
        var second = Api.Requests[2];
        var fetch = second.GetProperty("tools")[1];
        Assert.Equal(2, fetch.GetProperty("max_uses").GetInt32());
        Assert.Equal(25000, fetch.GetProperty("max_content_tokens").GetInt32());
        var message = Assert.Single(Asked(second));
        Assert.Contains($"do not open them again:\n{Url}", message, StringComparison.Ordinal);
        Assert.Contains($"without searching:\n{Shop}", message, StringComparison.Ordinal);
        Assert.DoesNotContain("ebay.de", message, StringComparison.Ordinal);
        Assert.Contains("- description: not found", message, StringComparison.Ordinal);
        Assert.Equal(["description"], AskedFields(second), StringComparer.Ordinal);
        Assert.Equal(
            [new LookupSearching(2), new LookupReading(2, "whisky.de"), new LookupChecking(2)],
            lookups.Steps.Skip(3)
        );
    }

    [Fact]
    public async Task A_page_too_long_to_be_read_in_full_may_be_opened_again()
    {
        var longPage = PageText + new string('x', 20_000);
        Api.Streams(
            Researched(Fetching("srvtoolu_1", Url), Page("srvtoolu_1", Url, longPage), Fields())
        );
        Api.Streams(Researched(Fields()));

        await lookups.LookUp(Labelled);

        Assert.Contains(
            $"which you may open again:\n{Url}",
            Assert.Single(Asked(Api.Requests[1])),
            StringComparison.Ordinal
        );
    }

    [Theory]
    [InlineData("refused")]
    [InlineData("error")]
    public async Task When_the_second_round_fails_the_first_stands(string failure)
    {
        Api.Streams(
            Researched(
                Fetching("srvtoolu_1", Url),
                Page("srvtoolu_1", Url, PageText),
                Fields(Nose())
            )
        );
        Api.Streams(Judged(("nose", 2)));
        if (failure == "refused")
        {
            Api.Refuses(500);
        }
        else
        {
            Api.Streams(Researched(Fields(Palate())));
            Api.Refuses(500);
        }

        var lookup = await lookups.LookUp(Labelled);

        Assert.Equal("Torfrauch, Zitrone", lookup.Values.Nose?.Value);
        Assert.Null(lookup.Values.Palate);
    }

    [Theory]
    [InlineData("max_tokens", "{\"found\":true,\"fields\":[{\"field\":\"nose\",\"va")]
    [InlineData("end_turn", "I could not finish.")]
    public async Task An_answer_that_is_cut_off_or_no_JSON_asks_again_for_everything(
        string stopReason,
        string text
    )
    {
        Api.Streams(Turn(stopReason, Usage, Text(text)));
        Api.Streams(
            Researched(
                Fetching("srvtoolu_1", Url),
                Page("srvtoolu_1", Url, PageText),
                Fields(Nose())
            )
        );
        Api.Streams(Judged(("nose", 2)));

        var lookup = await lookups.LookUp(Labelled);

        Assert.Equal("Torfrauch, Zitrone", lookup.Values.Nose?.Value);
        Assert.Equal(
            ["description", "nose", "palate", "finish"],
            AskedFields(Api.Requests[1]),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task A_Lookup_whose_answers_are_never_readable_fails()
    {
        Api.Streams(Researched(Text("{")));
        Api.Streams(Researched(Text("{")));

        Assert.Equal(AutofillErrors.LookupFailed, await lookups.Failure(Labelled));
    }

    [Theory]
    [InlineData(1_000_000, 0)]
    [InlineData(0, 10)]
    public async Task No_second_round_once_a_Lookup_may_have_cost_ten_cents(
        int inputTokens,
        int searches
    )
    {
        var usage =
            $$$"""{"input_tokens":{{{inputTokens}}},"output_tokens":0,"server_tool_use":{"web_search_requests":{{{searches}}}}}""";
        Api.Streams(Turn("end_turn", usage, Fields()));

        var lookup = await lookups.LookUp(Labelled);

        Assert.True(lookup.Found);
        Assert.Single(Api.Requests);
    }

    [Theory]
    [InlineData(
        """{"input_tokens":100000,"output_tokens":8000,"server_tool_use":{"web_search_requests":8}}""",
        2
    )]
    [InlineData(
        """{"cache_read_input_tokens":100001,"output_tokens":8000,"server_tool_use":{"web_search_requests":8}}""",
        1
    )]
    public async Task The_long_prompt_price_applies_above_100000_prompt_tokens(
        string usage,
        int requests
    )
    {
        Api.Streams(Turn("end_turn", usage, Fields()));
        Api.Streams(Researched(Fields()));

        await lookups.LookUp(Labelled);

        Assert.Equal(requests, Api.Requests.Count);
    }

    [Fact]
    public async Task No_second_round_starts_with_less_than_a_minute_left()
    {
        lookups.Settings["Anthropic:LookupTimeout"] = "00:00:59";
        Api.Streams(Researched(Fields()));

        var lookup = await lookups.LookUp(Labelled);

        Assert.True(lookup.Found);
        Assert.Single(Api.Requests);
    }
}
