namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingDeletedBottleTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private CabinetId home;
    private BottleId aberlour;
    private BottleId oban;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        var florian = await club.RegisterFirstOwner("florian");
        home = await club.CreateCabinet(florian, "Zuhause");
        host.SignIn(florian);
        aberlour = await tastingClub.Add(home, TastingClub.Whisky("Aberlour", 40m));
        oban = await tastingClub.Add(home, TastingClub.Whisky("Oban", 43m));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_Bottle_deleted_while_Claude_answers_stays_in_the_suggestion_as_a_copy()
    {
        var answer = new TaskCompletionSource();
        host.TastingAdvisor.AnswersWhen(answer.Task);
        var suggesting = tastingClub.Suggest(home, count: 2);
        await host.TastingAdvisor.AskedTimes(1);

        await tastingClub.DeleteBottle(oban);
        answer.SetResult();

        await ObanIsKeptAsACopy((await suggesting).Succeeded());
    }

    [Fact]
    public async Task A_Bottle_being_deleted_while_the_suggestion_is_saved_stays_as_a_copy()
    {
        await using var held = await HeldWrites.Begin(host.ConnectionString);
        await held.DeleteBottle(oban.Value);
        var suggesting = tastingClub.Suggest(home, count: 2);
        await held.UntilBlocked(1, suggesting);

        await held.Commit();

        await ObanIsKeptAsACopy((await suggesting).Succeeded());
    }

    [Fact]
    public async Task A_Bottle_being_deleted_while_a_Tasting_is_lined_up_is_not_suitable()
    {
        await using var held = await HeldWrites.Begin(host.ConnectionString);
        await held.DeleteBottle(oban.Value);
        var lining = tastingClub.LineUp(home, aberlour, oban);
        await held.UntilBlocked(1, lining);

        await held.Commit();

        Assert.Equal(TastingsErrors.BottleNotSuitable, (await lining).Failed());
        Assert.DoesNotContain(
            "<row",
            await tastingClub.Stored("tastings", "drams"),
            StringComparison.Ordinal
        );
    }

    [Fact]
    public async Task A_Bottle_being_deleted_while_it_is_added_to_the_Line_up_is_not_suitable()
    {
        var lined = (await tastingClub.LineUp(home, aberlour, oban)).Succeeded();
        var talisker = await tastingClub.Add(home, TastingClub.Whisky("Talisker"));
        await using var held = await HeldWrites.Begin(host.ConnectionString);
        await held.DeleteBottle(talisker.Value);
        var changing = tastingClub.SetLineUp(
            lined.Id,
            [
                .. lined.Drams.Select(dram => LineUpEntry.Of(dram.Id, bottle: null).Succeeded()),
                LineUpEntry.Of(dram: null, talisker).Succeeded(),
            ]
        );
        await held.UntilBlocked(1, changing);

        await held.Commit();

        Assert.Equal(TastingsErrors.BottleNotSuitable, (await changing).Failed());
        Assert.Equal(lined.Drams, (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    private async Task ObanIsKeptAsACopy(TastingDetails suggested)
    {
        var stored = (await tastingClub.Find(suggested.Id)).Succeeded();
        Assert.Equal(suggested.Drams, stored.Drams);
        Assert.Equal("Aberlour, Oban", string.Join(", ", stored.Drams.Select(dram => dram.Name)));
        Assert.Equal([aberlour, null], stored.Drams.Select(dram => dram.Bottle).ToArray());
        Assert.Equal(
            1,
            (
                await host.Use<Tastings, RemainingAllowance>(tastings =>
                    tastings.Allowance(TestContext.Current.CancellationToken)
                )
            ).Remaining
        );
    }
}
