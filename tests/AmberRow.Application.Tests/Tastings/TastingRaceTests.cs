namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingRaceTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        home = await club.CreateCabinet(florian, "Zuhause");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Two_Drams_added_at_once_never_make_more_than_six()
    {
        var lined = await LinedUp(5);
        var one = await Bottle("Talisker");
        var other = await Bottle("Oban");

        var (first, second) = await Overlapping(
            () => tastingClub.SetLineUp(lined.Id, [.. lined.Drams.Select(Keep), Pour(one)]),
            () => tastingClub.SetLineUp(lined.Id, [.. lined.Drams.Select(Keep), Pour(other)])
        );
        first.Succeeded();
        second.Succeeded();

        Assert.Equal([.. Bottles(lined), other], await PouredBottles(lined.Id));
    }

    [Fact]
    public async Task The_same_Bottle_added_at_once_is_poured_once()
    {
        var lined = await LinedUp(2);
        var added = await Bottle("Talisker");

        var (first, second) = await Overlapping(
            () => tastingClub.SetLineUp(lined.Id, [.. lined.Drams.Select(Keep), Pour(added)]),
            () => tastingClub.SetLineUp(lined.Id, [.. lined.Drams.Select(Keep), Pour(added)])
        );
        first.Succeeded();
        second.Succeeded();

        Assert.Equal([.. Bottles(lined), added], await PouredBottles(lined.Id));
    }

    [Fact]
    public async Task A_Dram_removed_twice_at_once_is_removed()
    {
        var lined = await LinedUp(3);

        var (first, second) = await Overlapping(
            () => tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Keep(lined.Drams[1])),
            () => tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Keep(lined.Drams[1]))
        );
        first.Succeeded();
        second.Succeeded();

        Assert.Equal(lined.Drams.Take(2), (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    [Fact]
    public async Task Moving_a_Dram_that_is_removed_at_once_finds_it_gone()
    {
        var lined = await LinedUp(3);

        var (removed, moved) = await Overlapping(
            () => tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Keep(lined.Drams[1])),
            () =>
                tastingClub.SetLineUp(
                    lined.Id,
                    Keep(lined.Drams[2]),
                    Keep(lined.Drams[1]),
                    Keep(lined.Drams[0])
                )
        );
        removed.Succeeded();

        Assert.Equal(TastingsErrors.DramGone, moved.Failed());
    }

    [Fact]
    public async Task A_Favourite_removed_from_the_Line_up_at_once_is_unknown()
    {
        var lined = await LinedUp(3);

        var (removed, completed) = await Overlapping(
            () => tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Keep(lined.Drams[1])),
            () => tastingClub.Complete(lined.Id, lined.Drams[2].Id)
        );
        removed.Succeeded();

        Assert.Equal(TastingsErrors.FavouriteUnknown, completed.Failed());
    }

    [Fact]
    public async Task A_Line_up_saved_while_the_Tasting_is_completed_is_refused()
    {
        var lined = await LinedUp(3);

        var (completed, saved) = await Overlapping(
            () => tastingClub.Complete(lined.Id, lined.Drams[2].Id),
            () => tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Keep(lined.Drams[1]))
        );
        completed.Succeeded();

        Assert.Equal(TastingsErrors.AlreadyCompleted, saved.Failed());
        Assert.Equal(lined.Drams, (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    [Fact]
    public async Task A_Tasting_deleted_twice_at_once_is_not_found_the_second_time()
    {
        var lined = await LinedUp(2);

        var (first, second) = await Overlapping(
            () => tastingClub.Delete(lined.Id),
            () => tastingClub.Delete(lined.Id)
        );

        first.Succeeded();
        Assert.Equal(TastingsErrors.NotFound, second.Failed());
    }

    [Fact]
    public async Task A_Line_up_saved_while_the_Tasting_is_deleted_finds_nothing()
    {
        var lined = await LinedUp(3);
        await using var writes = await HeldWrites.Begin(host.ConnectionString);
        await writes.DeleteEveryTasting();

        var saving = tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[1]), Keep(lined.Drams[0]));
        await writes.UntilBlocked(1, saving);
        await writes.Commit();

        Assert.Equal(TastingsErrors.NotFound, (await saving).Failed());
    }

    private async Task<(T First, T Second)> Overlapping<T>(
        Func<Task<T>> first,
        Func<Task<T>> second
    )
    {
        await using var writes = await HeldWrites.Begin(host.ConnectionString);
        await writes.LockAgainstWrites();

        var firstRunning = first();
        await writes.UntilBlocked(1, firstRunning);
        var secondRunning = second();
        await writes.UntilBlocked(2, secondRunning);
        await writes.Commit();

        return (await firstRunning, await secondRunning);
    }

    private async Task<TastingDetails> LinedUp(int count)
    {
        var bottles = new List<BottleId>();
        for (var index = 0; index < count; index++)
        {
            bottles.Add(await Bottle($"Bottle {index}"));
        }

        return (await tastingClub.LineUp(home, bottles)).Succeeded();
    }

    private Task<BottleId> Bottle(string name) => tastingClub.Add(home, TastingClub.Whisky(name));

    private async Task<IEnumerable<BottleId>> PouredBottles(TastingId tasting) =>
        Bottles((await tastingClub.Find(tasting)).Succeeded());

    private static IEnumerable<BottleId> Bottles(TastingDetails tasting) =>
        tasting.Drams.Select(dram => dram.Bottle).OfType<BottleId>();

    private static LineUpEntry Keep(DramDetails dram) =>
        LineUpEntry.Of(dram.Id, bottle: null).Succeeded();

    private static LineUpEntry Pour(BottleId bottle) =>
        LineUpEntry.Of(dram: null, bottle).Succeeded();
}
