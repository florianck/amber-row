namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingSuggestionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private CabinetId home;

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        home = await club.CreateCabinet(florian, "Zuhause");
        host.SignIn(florian);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task The_suggestion_is_stored_in_our_order_not_in_Claudes()
    {
        var strong = await Whisky("Aberlour", 60m);
        var mild = await Whisky("Oban", 40m);
        host.TastingAdvisor.AnswersWith(question =>
            FakeTastingAdvisor.Pouring(question.Offered.OrderByDescending(o => o.AlcoholByVolume))
        );

        var suggested = (await tastingClub.Suggest(home, count: 2)).Succeeded();

        Assert.Equal(
            [mild, strong],
            suggested.Drams.Select(dram => dram.Bottle).OfType<BottleId>()
        );
        Assert.Equal("Vom Obstgarten ans Lagerfeuer", suggested.Title);
        Assert.Equal("Heute wird es langsam wärmer.", suggested.Thread);
        Assert.Equal(4, suggested.Tasters);
        var stored = (await tastingClub.Find(suggested.Id)).Succeeded();
        Assert.Equal(suggested.Drams, stored.Drams);
        Assert.Equal(1, await Left());
    }

    [Fact]
    public async Task Only_suitable_Bottles_of_the_Cabinet_are_offered_with_the_trimmed_Wish()
    {
        var one = await Whisky("Aberlour");
        var other = await Whisky("Oban");
        var finished = await Whisky("Talisker");
        await tastingClub.Edit(finished, new BottleChanges { Finished = true });
        var offMenu = await Whisky("Lagavulin");
        await tastingClub.Edit(offMenu, new BottleChanges { OffMenu = true });
        await tastingClub.Add(
            home,
            new BottleDraft { Name = "Hendrick's", SpiritCategory = SpiritCategory.Gin }
        );
        var elsewhere = await club.CreateCabinet(florian, "Büro");
        await tastingClub.Add(elsewhere, TastingClub.Whisky("Ardbeg"));

        (await tastingClub.Suggest(home, count: 2, wish: "  etwas Mildes ")).Succeeded();

        var question = Assert.Single(host.TastingAdvisor.Asked);
        Assert.Equal(
            [one, other],
            question
                .Offered.OrderBy(bottle => bottle.Name, StringComparer.Ordinal)
                .Select(bottle => bottle.Id)
        );
        Assert.Equal(2, question.Count);
        Assert.Equal("etwas Mildes", question.Wish);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task A_blank_Wish_is_no_Wish(string? wish)
    {
        await TwoWhiskies();

        (await tastingClub.Suggest(home, count: 2, wish: wish)).Succeeded();

        Assert.Null(Assert.Single(host.TastingAdvisor.Asked).Wish);
    }

    [Fact]
    public async Task A_Wish_of_200_characters_is_heard()
    {
        await TwoWhiskies();
        var longest = new string('a', 200);

        (await tastingClub.Suggest(home, count: 2, wish: $" {longest} ")).Succeeded();

        Assert.Equal(longest, Assert.Single(host.TastingAdvisor.Asked).Wish);
    }

    [Fact]
    public async Task Invalid_input_reserves_and_asks_nothing()
    {
        await TwoWhiskies();

        Assert.Equal(
            TastingsErrors.BottleCountOutOfRange,
            (await tastingClub.Suggest(home, count: 1)).Failed()
        );
        Assert.Equal(
            TastingsErrors.BottleCountOutOfRange,
            (await tastingClub.Suggest(home, count: 7)).Failed()
        );
        Assert.Equal(
            TastingsErrors.TastersOutOfRange,
            (await tastingClub.Suggest(home, count: 2, tasters: 0)).Failed()
        );
        Assert.Equal(
            TastingsErrors.WishTooLong,
            (await tastingClub.Suggest(home, count: 2, wish: new string('a', 201))).Failed()
        );

        await NothingWasAsked();
    }

    [Fact]
    public async Task Too_few_suitable_Bottles_reserve_and_ask_nothing()
    {
        await TwoWhiskies();

        Assert.Equal(
            TastingsErrors.TooFewBottles,
            (await tastingClub.Suggest(home, count: 3)).Failed()
        );

        await NothingWasAsked();
    }

    [Fact]
    public async Task Somebody_who_is_not_a_Member_finds_no_Cabinet()
    {
        await TwoWhiskies();
        host.SignIn(await club.RegisterInvited(florian, "greta"));

        Assert.Equal(TastingsErrors.NotFound, (await tastingClub.Suggest(home, count: 2)).Failed());

        await NothingWasAsked();
    }

    [Fact]
    public async Task The_Member_who_asks_is_charged()
    {
        await TwoWhiskies();
        var greta = await club.RegisterInvited(florian, "greta");
        await club.Join(florian, home, greta);
        host.SignIn(greta);

        (await tastingClub.Suggest(home, count: 2)).Succeeded();

        Assert.Equal(1, await Left());
        host.SignIn(florian);
        Assert.Equal(2, await Left());
    }

    [Fact]
    public async Task A_used_up_Allowance_and_a_used_up_Budget_are_told_apart_without_a_call()
    {
        await TwoWhiskies();
        (await tastingClub.Suggest(home, count: 2)).Succeeded();
        (await tastingClub.Suggest(home, count: 2)).Succeeded();

        Assert.Equal(
            TastingsErrors.AllowanceUsedUp,
            (await tastingClub.Suggest(home, count: 2)).Failed()
        );

        var greta = await club.RegisterInvited(florian, "greta");
        await club.Join(florian, home, greta);
        host.SignIn(greta);
        (await tastingClub.Suggest(home, count: 2)).Succeeded();
        Assert.Equal(
            TastingsErrors.BudgetUsedUp,
            (await tastingClub.Suggest(home, count: 2)).Failed()
        );
        Assert.Equal(1, await Left());
        Assert.Equal(3, host.TastingAdvisor.Asked.Count);
    }

    [Fact]
    public async Task A_suggestion_that_fails_is_not_charged()
    {
        await TwoWhiskies();
        host.TastingAdvisor.Fails();

        for (var attempt = 0; attempt < 4; attempt++)
        {
            Assert.Equal(
                TastingsErrors.SuggestionFailed,
                (await tastingClub.Suggest(home, count: 2)).Failed()
            );
        }

        await NothingIsCharged();
    }

    [Fact]
    public async Task An_advisor_that_throws_is_not_charged()
    {
        await TwoWhiskies();
        host.TastingAdvisor.Throws(new InvalidOperationException("broken"));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            tastingClub.Suggest(home, count: 2)
        );

        await NothingIsCharged();
    }

    [Fact]
    public async Task An_answer_our_rules_refuse_is_neither_stored_nor_charged()
    {
        await TwoWhiskies();
        host.TastingAdvisor.AnswersWith(question =>
            FakeTastingAdvisor.Pouring([question.Offered[0], question.Offered[0]])
        );

        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            (await tastingClub.Suggest(home, count: 2)).Failed()
        );

        await NothingIsCharged();
    }

    [Fact]
    public async Task A_Cabinet_deleted_while_Claude_answers_is_not_found_and_nothing_is_charged()
    {
        await TwoWhiskies();
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);
        var suggesting = tastingClub.Suggest(home, count: 2);
        await host.TastingAdvisor.AskedTimes(1);
        (await club.DeleteCabinet(florian, home)).Succeeded();
        host.SignIn(florian);

        answer.SetResult();

        Assert.Equal(TastingsErrors.NotFound, (await suggesting).Failed());
        await NothingIsCharged();
    }

    [Fact]
    public async Task A_request_cancelled_during_the_call_still_saves_and_charges()
    {
        await TwoWhiskies();
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);
        using var request = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        var suggesting = SuggestWithin(request.Token);
        await host.TastingAdvisor.AskedTimes(1);

        await request.CancelAsync();
        answer.SetResult();

        var suggested = (await suggesting).Succeeded();
        (await tastingClub.Find(suggested.Id)).Succeeded();
        Assert.Equal(1, await Left());
    }

    [Fact]
    public async Task A_request_cancelled_before_the_call_charges_nothing()
    {
        await TwoWhiskies();
        using var request = new CancellationTokenSource();
        await request.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => SuggestWithin(request.Token));

        await NothingWasAsked();
    }

    [Fact]
    public async Task Requests_at_once_never_take_more_than_the_Allowance()
    {
        await TwoWhiskies();
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);

        var requests = Enumerable
            .Range(0, 4)
            .Select(_ => tastingClub.Suggest(home, count: 2))
            .ToArray();
        await host.TastingAdvisor.AskedTimes(2);
        var refused = new List<Task<Result<TastingDetails>>>();
        while (refused.Count < 2)
        {
            var finished = await Task.WhenAny(requests.Except(refused));
            refused.Add(finished);
        }

        foreach (var request in refused)
        {
            Assert.Equal(TastingsErrors.AllowanceUsedUp, (await request).Failed());
        }

        Assert.Equal(0, await Left());
        answer.SetResult();
        foreach (var request in requests.Except(refused))
        {
            (await request).Succeeded();
        }

        Assert.Equal(2, host.TastingAdvisor.Asked.Count);
        Assert.Equal(0, await Left());
    }

    [Fact]
    public async Task Requests_that_fail_at_once_give_everything_back()
    {
        await TwoWhiskies();
        host.TastingAdvisor.Fails();
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);

        var first = tastingClub.Suggest(home, count: 2);
        var second = tastingClub.Suggest(home, count: 2);
        await host.TastingAdvisor.AskedTimes(2);
        answer.SetResult();

        Assert.Equal(TastingsErrors.SuggestionFailed, (await first).Failed());
        Assert.Equal(TastingsErrors.SuggestionFailed, (await second).Failed());
        await NothingIsCharged();
    }

    private Task<Result<TastingDetails>> SuggestWithin(CancellationToken request) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.Suggest(home, new TastingRequest(2, 4, Wish: null), request)
        );

    private Task<BottleId> Whisky(string name, decimal alcoholByVolume = 43m) =>
        tastingClub.Add(home, TastingClub.Whisky(name, alcoholByVolume));

    private async Task TwoWhiskies()
    {
        await Whisky("Aberlour");
        await Whisky("Oban");
    }

    private async Task<int> Left() =>
        (
            await host.Use<Tastings, RemainingAllowance>(tastings =>
                tastings.Allowance(Cancellation)
            )
        ).Remaining;

    private async Task NothingWasAsked()
    {
        Assert.Empty(host.TastingAdvisor.Asked);
        await NoRowsIn("tastings", "tasting_allowances", "tasting_budgets");
    }

    private async Task NoRowsIn(params IReadOnlyList<string> tables) =>
        Assert.DoesNotContain("<row", await tastingClub.Stored(tables), StringComparison.Ordinal);

    private async Task NothingIsCharged()
    {
        Assert.Equal(2, await Left());
        await NoRowsIn("tastings");
        Assert.DoesNotContain(
            "<used>1</used>",
            await tastingClub.Stored("tasting_allowances", "tasting_budgets"),
            StringComparison.Ordinal
        );
        var budgets = await tastingClub.Stored("tasting_budgets");
        Assert.Contains("<used>0</used>", budgets, StringComparison.Ordinal);
    }
}
