namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Auth;
using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingDeletionRaceTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private CabinetId home;
    private BottleId aberlour;
    private BottleId oban;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        home = await club.CreateCabinet(florian, "Zuhause");
        host.SignIn(florian);
        aberlour = await tastingClub.Add(home, TastingClub.Whisky("Aberlour", 40m));
        oban = await tastingClub.Add(home, TastingClub.Whisky("Oban", 43m));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_account_deleted_while_Claude_answers_costs_the_Budget_nothing()
    {
        var (suggesting, answer) = await Asking();

        await DeleteTheAccount();
        answer.SetResult();

        Assert.Equal(TastingsErrors.NotFound, (await suggesting).Failed());
        await NothingIsCharged();
    }

    [Fact]
    public async Task An_account_deleted_while_Claude_fails_costs_the_Budget_nothing()
    {
        host.TastingAdvisor.Fails();
        var (suggesting, answer) = await Asking();

        await DeleteTheAccount();
        answer.SetResult();

        Assert.Equal(TastingsErrors.SuggestionFailed, (await suggesting).Failed());
        await NothingIsCharged();
    }

    [Fact]
    public async Task A_Line_up_saved_while_its_Cabinet_is_deleted_does_not_deadlock()
    {
        var tasting = (await tastingClub.LineUp(home, aberlour, oban)).Succeeded();
        var talisker = await tastingClub.Add(home, TastingClub.Whisky("Talisker"));
        await using var held = await HeldWrites.Begin(host.ConnectionString);
        await held.LockEveryTasting();
        var saving = tastingClub.SetLineUp(
            tasting.Id,
            [
                .. tasting.Drams.Select(dram => LineUpEntry.Of(dram.Id, bottle: null).Succeeded()),
                LineUpEntry.Of(dram: null, talisker).Succeeded(),
            ]
        );
        await held.UntilBlocked(1, saving);
        var deleting = club.DeleteCabinet(florian, home);
        await held.UntilBlocked(2, deleting);

        await held.Commit();

        (await saving).Succeeded();
        (await deleting).Succeeded();
    }

    [Fact]
    public async Task A_Tasting_lined_up_while_its_Cabinet_is_deleted_is_not_found()
    {
        (await tastingClub.LineUp(home, aberlour, oban)).Succeeded();
        await using var held = await HeldWrites.Begin(host.ConnectionString);
        await held.LockEveryTasting();
        var deleting = club.DeleteCabinet(florian, home);
        await held.UntilBlocked(1, deleting);
        var lining = tastingClub.LineUp(home, aberlour, oban);
        await held.UntilBlocked(2, lining);

        await held.Commit();

        Assert.Equal(TastingsErrors.NotFound, (await lining).Failed());
        (await deleting).Succeeded();
    }

    private async Task<(
        Task<Result<TastingDetails>> Suggesting,
        TaskCompletionSource Answer
    )> Asking()
    {
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);
        var suggesting = tastingClub.Suggest(home, count: 2);
        await host.TastingAdvisor.AskedTimes(1);
        return (suggesting, answer);
    }

    private async Task DeleteTheAccount() =>
        (
            await host.Use<Auth, Result>(auth =>
                auth.DeleteAccount(
                    florian,
                    new AccountDeletion("florian"),
                    TestContext.Current.CancellationToken
                )
            )
        ).Succeeded();

    private async Task NothingIsCharged()
    {
        var stored = await tastingClub.Stored("tasting_budgets", "tasting_allowances", "tastings");
        Assert.Contains("<used>0</used>", stored, StringComparison.Ordinal);
        Assert.DoesNotContain("<used>1</used>", stored, StringComparison.Ordinal);
        Assert.DoesNotContain("<title>", stored, StringComparison.Ordinal);
    }
}
