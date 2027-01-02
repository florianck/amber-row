namespace AmberRow.Api.Tests.Autofill;

using System.Net;
using AmberRow.Api.Tests.Testing;
using AmberRow.Domain.Autofill;
using static AmberRow.Api.Tests.Autofill.Lookups;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class LookupAllowanceEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task A_used_up_Lookup_Allowance_is_a_problem_and_no_stream()
    {
        var lookup = FakeLookup.Answering(FakeLookup.Found);
        await using var app = await postgres.StartApp(lookup, ("Autofill:LookupAllowance", "1"));
        using var florian = await SignedInFirstOwner(app);
        Assert.Equal("done", await LastStep(florian));

        using var refused = await LookUp(florian);

        await AssertProblem(refused, HttpStatusCode.Conflict, "autofill.lookup-allowance-used-up");
        Assert.Equal(1, lookup.TimesAsked);
    }

    [Fact]
    public async Task A_used_up_Lookup_Budget_is_a_problem_of_its_own()
    {
        await using var app = await postgres.StartApp(
            FakeLookup.Answering(FakeLookup.Found),
            ("Autofill:LookupBudget", "1")
        );
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        Assert.Equal("done", await LastStep(florian));

        using var refused = await LookUp(niko);

        await AssertProblem(refused, HttpStatusCode.Conflict, "autofill.lookup-budget-used-up");
        Assert.Equal(10, await LookupsLeft(niko));
    }

    [Fact]
    public async Task A_Lookup_that_finds_nothing_counts()
    {
        await using var app = await postgres.StartApp(
            FakeLookup.Answering(FakeLookup.FoundNothing)
        );
        using var florian = await SignedInFirstOwner(app);

        Assert.Equal("done", await LastStep(florian));

        Assert.Equal(9, await LookupsLeft(florian));
    }

    [Fact]
    public async Task A_failed_Lookup_ends_the_stream_and_is_given_back()
    {
        await using var app = await postgres.StartApp(
            FakeLookup.Answering(AutofillErrors.LookupFailed),
            ("Autofill:LookupBudget", "1")
        );
        using var florian = await SignedInFirstOwner(app);

        using var answered = await LookUp(florian);

        Assert.Equal(
            """{"step":"failed","round":1,"host":null,"result":null}""",
            (await AllLines(answered))[^1].GetRawText()
        );
        Assert.Equal(10, await LookupsLeft(florian));
        Assert.Equal("failed", await LastStep(florian));
    }

    [Fact]
    public async Task A_Lookup_that_breaks_with_an_exception_ends_the_stream_and_is_given_back()
    {
        await using var app = await postgres.StartApp(
            new FakeLookup { Breaks = new InvalidOperationException("broken") }
        );
        using var florian = await SignedInFirstOwner(app);

        Assert.Equal("failed", await LastStep(florian));

        Assert.Equal(10, await LookupsLeft(florian));
    }

    [Fact]
    public async Task A_Lookup_past_its_time_limit_ends_the_stream_and_is_given_back()
    {
        await using var claude = await FakeClaude.Start();
        claude.Hangs = true;
        await using var app = await postgres.StartApp(
            lookup: null,
            ("Anthropic:BaseUrl", claude.BaseUrl.ToString()),
            ("Anthropic:ApiKey", FakeClaude.ApiKey),
            ("Anthropic:LookupTimeout", "00:00:00.200")
        );
        using var florian = await SignedInFirstOwner(app);

        Assert.Equal("failed", await LastStep(florian));

        Assert.Equal(10, await LookupsLeft(florian));
    }

    [Fact]
    public async Task An_aborted_Lookup_counts_and_stops_the_call_to_Claude()
    {
        var lookup = new FakeLookup();
        await using var app = await postgres.StartApp(lookup);
        using var florian = await SignedInFirstOwner(app);
        using var abort = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        using var answered = await LookUp(florian, cancellationToken: abort.Token);
        using var lines = await LinesOf(answered);
        await NextLine(lines);

        await abort.CancelAsync();
        answered.Dispose();

        await lookup.Abandoned.WaitAsync(TimeSpan.FromSeconds(30), Cancellation);
        Assert.Equal(9, await LookupsLeft(florian));
    }

    [Theory]
    [InlineData("Autofill:LookupAllowance", "autofill.lookup-allowance-used-up")]
    [InlineData("Autofill:LookupBudget", "autofill.lookup-budget-used-up")]
    public async Task Of_two_requests_at_once_for_the_last_Lookup_one_is_refused(
        string limit,
        string code
    )
    {
        var lookup = new FakeLookup();
        await using var app = await postgres.StartApp(lookup, (limit, "1"));
        using var florian = await SignedInFirstOwner(app);

        var both = await Task.WhenAll(LookUp(florian), LookUp(florian));

        var refused = Assert.Single(both, response => !response.IsSuccessStatusCode);
        await AssertProblem(refused, HttpStatusCode.Conflict, code);
        lookup.Answer(FakeLookup.Found);
        await AllLines(Assert.Single(both, response => response.IsSuccessStatusCode));
        Assert.Equal(1, lookup.TimesAsked);
        Array.ForEach(both, response => response.Dispose());
    }
}
