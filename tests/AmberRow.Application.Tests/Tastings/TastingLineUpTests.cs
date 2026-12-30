namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingLineUpTests(AmberRowTestHost host) : IAsyncLifetime
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Six_Drams_are_reversed_in_one_save()
    {
        var lined = await LinedUp(6);

        var saved = (
            await tastingClub.SetLineUp(lined.Id, [.. lined.Drams.Reverse().Select(Keep)])
        ).Succeeded();
        var found = (await tastingClub.Find(lined.Id)).Succeeded();

        Assert.Equal(lined.Drams.Reverse(), saved.Drams);
        Assert.Equal(lined.Drams.Reverse(), found.Drams);
    }

    [Fact]
    public async Task Swapped_added_and_removed_Drams_are_stored()
    {
        var lined = await LinedUp(3);
        var added = await tastingClub.Add(home, TastingClub.Whisky("Talisker", 45.8m));

        (
            await tastingClub.SetLineUp(
                lined.Id,
                Keep(lined.Drams[2]),
                Pour(added),
                Keep(lined.Drams[0])
            )
        ).Succeeded();
        var found = (await tastingClub.Find(lined.Id)).Succeeded();

        Assert.Equal(lined.Drams[2], found.Drams[0]);
        Assert.Equal((added, "Talisker"), (found.Drams[1].Bottle, found.Drams[1].Name));
        Assert.Equal(lined.Drams[0], found.Drams[2]);
    }

    [Fact]
    public async Task A_Dram_whose_Bottle_is_deleted_stays_with_its_texts_and_facts()
    {
        var mild = await tastingClub.Add(
            home,
            TastingClub.Whisky("Glenkinchie", 40m) with
            {
                Producer = "Diageo",
                AgeInYears = 12,
                Texts = [new("de", "Leicht und blumig.", "Zitrone", "Honig", "kurz")],
            }
        );
        var strong = await tastingClub.Add(home, TastingClub.Whisky("Aberlour", 59m));
        var lined = (await tastingClub.LineUp(home, mild, strong)).Succeeded();
        var glenkinchie = lined.Drams[0];
        await tastingClub.DeleteBottle(mild);

        var saved = (
            await tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[1]), Keep(glenkinchie))
        ).Succeeded();
        var found = (await tastingClub.Find(lined.Id)).Succeeded();

        var expected = glenkinchie with { Bottle = null, Available = false };
        Assert.Equal(expected, saved.Drams[1]);
        Assert.Equal(expected, found.Drams[1]);
    }

    [Fact]
    public async Task A_Bottle_of_another_Cabinet_is_not_added()
    {
        var lined = await LinedUp(2);
        var office = await club.CreateCabinet(florian, "Büro");
        var elsewhere = await tastingClub.Add(office, TastingClub.Whisky("Talisker"));

        var refused = await tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[0]), Pour(elsewhere));

        AssertRefused(TastingsErrors.BottleNotSuitable, refused);
        Assert.Equal(lined.Drams, (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    [Fact]
    public async Task Another_Member_changes_the_Line_up_and_completes_the_Tasting()
    {
        var lined = await LinedUp(2);
        await JoinedByNiko();

        (
            await tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[1]), Keep(lined.Drams[0]))
        ).Succeeded();
        var completed = (await tastingClub.Complete(lined.Id, lined.Drams[1].Id)).Succeeded();
        var found = (await tastingClub.Find(lined.Id)).Succeeded();
        var listed = Assert.Single(
            (
                await host.Use<Tastings, Result<IReadOnlyList<TastingSummary>>>(tastings =>
                    tastings.InCabinet(home, Cancellation)
                )
            ).Succeeded()
        );

        Assert.Equal(lined.Drams[1].Id, completed.FavouriteDram);
        Assert.Equal(lined.Drams[1].Id, found.FavouriteDram);
        Assert.Equal(
            host.Clock.GetUtcNow(),
            found.CompletedAt.GetValueOrDefault(),
            TimeSpan.FromMilliseconds(1)
        );
        Assert.Equal(found.CompletedAt, listed.CompletedAt);
        Assert.Equal(lined.Drams[1].Name, listed.FavouriteName);
    }

    [Fact]
    public async Task A_completed_Tasting_keeps_its_Line_up()
    {
        var lined = await LinedUp(2);
        await JoinedByNiko();
        (await tastingClub.Complete(lined.Id, favourite: null)).Succeeded();
        host.SignIn(florian);

        var refused = await tastingClub.SetLineUp(
            lined.Id,
            Keep(lined.Drams[1]),
            Keep(lined.Drams[0])
        );

        AssertRefused(TastingsErrors.AlreadyCompleted, refused);
        Assert.Equal(lined.Drams, (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    [Fact]
    public async Task A_Dram_another_Member_has_removed_is_gone()
    {
        var lined = await LinedUp(3);
        await JoinedByNiko();
        var (first, second, third) = (lined.Drams[0], lined.Drams[1], lined.Drams[2]);
        (await tastingClub.SetLineUp(lined.Id, Keep(first), Keep(third))).Succeeded();
        host.SignIn(florian);

        var refused = await tastingClub.SetLineUp(lined.Id, Keep(third), Keep(second), Keep(first));
        var favourite = await tastingClub.Complete(lined.Id, second.Id);

        AssertRefused(TastingsErrors.DramGone, refused);
        AssertRefused(TastingsErrors.FavouriteUnknown, favourite);
        var found = (await tastingClub.Find(lined.Id)).Succeeded();
        Assert.Equal([first.Id, third.Id], found.Drams.Select(dram => dram.Id));
        Assert.Null(found.CompletedAt);
    }

    [Fact]
    public async Task Of_two_overlapping_reorderings_the_later_save_wins()
    {
        var lined = await LinedUp(3);
        var (first, second, third) = (lined.Drams[0], lined.Drams[1], lined.Drams[2]);

        var later = await host.Use<Tastings, Result<TastingDetails>>(async stale =>
        {
            (await stale.Find(lined.Id, Cancellation)).Succeeded();
            (
                await tastingClub.SetLineUp(lined.Id, Keep(third), Keep(second), Keep(first))
            ).Succeeded();
            return await stale.SetLineUp(
                lined.Id,
                [Keep(second), Keep(third), Keep(first)],
                Cancellation
            );
        });

        later.Succeeded();
        Assert.Equal([second, third, first], (await tastingClub.Find(lined.Id)).Succeeded().Drams);
    }

    [Fact]
    public async Task Someone_who_is_not_a_Member_finds_nothing_to_change_or_complete()
    {
        var lined = await LinedUp(2);
        host.SignIn(niko);

        AssertRefused(
            TastingsErrors.NotFound,
            await tastingClub.SetLineUp(lined.Id, Keep(lined.Drams[1]), Keep(lined.Drams[0]))
        );
        AssertRefused(
            TastingsErrors.NotFound,
            await tastingClub.Complete(lined.Id, favourite: null)
        );
    }

    private async Task<TastingDetails> LinedUp(int count)
    {
        var bottles = new List<BottleId>();
        for (var number = 0; number < count; number++)
        {
            bottles.Add(
                await tastingClub.Add(home, TastingClub.Whisky($"Bottle {number}", 40m + number))
            );
        }

        return (await tastingClub.LineUp(home, bottles)).Succeeded();
    }

    private async Task JoinedByNiko()
    {
        await club.Join(florian, home, niko);
        host.SignIn(niko);
    }

    private static LineUpEntry Keep(DramDetails dram) =>
        LineUpEntry.Of(dram.Id, bottle: null).Succeeded();

    private static LineUpEntry Pour(BottleId bottle) =>
        LineUpEntry.Of(dram: null, bottle).Succeeded();

    private static void AssertRefused(Error expected, Result<TastingDetails> result)
    {
        Assert.True(result.IsFailure(out var refused, out _));
        Assert.Equal(expected, refused);
    }
}
