namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Domain.Tests.Testing;

public sealed class TastingLineUpTests
{
    private static readonly BottleOnOffer Aberlour = Offered.Whisky("Aberlour", 40);

    private static readonly BottleOnOffer Balvenie = Offered.Whisky("Balvenie", 43);

    private static readonly BottleOnOffer Caol = Offered.Whisky("Caol Ila", 46);

    private static readonly BottleOnOffer Dalmore = Offered.Whisky("Dalmore", 50, 15) with
    {
        Producer = "Whyte & Mackay",
        Style = "Single Malt",
        Country = "GB",
        Region = "Highlands",
        Description = "Dunkel.",
        Nose = "Orange",
        Palate = "Schokolade",
        Finish = "Lang",
    };

    [Fact]
    public void The_given_order_wins_and_kept_Drams_keep_their_texts_and_traits()
    {
        var tasting = Suggested(Aberlour, Balvenie, Caol);
        var (first, second, third) = (tasting.Drams[0], tasting.Drams[1], tasting.Drams[2]);

        Set(tasting, [Keep(third), Keep(first), Keep(second)]).Succeeded();

        Assert.Equal([third, first, second], tasting.Drams);
        Assert.Equal([0, 1, 2], tasting.Drams.Select(dram => dram.Position));
        Assert.Equal(("Story", Smoke.None), (third.Story, third.Smoke));
        Assert.Null(tasting.Thread);
        Assert.Equal("Title", tasting.Title);
    }

    [Fact]
    public void Saving_the_same_Line_up_keeps_the_thread()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var drams = tasting.Drams;

        Set(tasting, [.. drams.Select(Keep)]).Succeeded();

        Assert.Equal(drams, tasting.Drams);
        Assert.Equal("Thread", tasting.Thread);
    }

    [Fact]
    public void A_swapped_in_Bottle_is_copied_without_traits()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var kept = tasting.Drams[0];
        var replaced = tasting.Drams[1];

        Set(tasting, [Keep(kept), Pour(Dalmore)], Dalmore).Succeeded();

        var dram = tasting.Drams[1];
        Assert.Same(kept, tasting.Drams[0]);
        Assert.NotEqual(replaced.Id, dram.Id);
        Assert.Equal((Dalmore.Id, "Dalmore", 1), (dram.Bottle, dram.Name, dram.Position));
        Assert.Equal(
            ("Whyte & Mackay", "Single Malt", "GB", "Highlands", 15, 50m),
            (
                dram.Producer,
                dram.Style,
                dram.Country,
                dram.Region,
                dram.AgeInYears,
                dram.AlcoholByVolume
            )
        );
        Assert.Equal(
            ("Dunkel.", "Orange", "Schokolade", "Lang"),
            (dram.Story, dram.Nose, dram.Palate, dram.Finish)
        );
        Assert.Null(dram.Smoke);
        Assert.Null(dram.Richness);
        Assert.Null(tasting.Thread);
    }

    [Fact]
    public void Drams_can_be_added_and_removed()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var (first, second) = (tasting.Drams[0], tasting.Drams[1]);

        Set(tasting, [Keep(first), Keep(second), Pour(Caol)], Caol).Succeeded();

        Assert.Equal(["Aberlour", "Balvenie", "Caol Ila"], Offered.Names(tasting));
        Assert.Null(tasting.Thread);

        Set(tasting, [Keep(first), Keep(tasting.Drams[2])]).Succeeded();

        Assert.Equal(["Aberlour", "Caol Ila"], Offered.Names(tasting));
        Assert.Equal([0, 1], tasting.Drams.Select(dram => dram.Position));
    }

    [Fact]
    public void Removing_the_last_Dram_clears_the_thread()
    {
        var tasting = Suggested(Aberlour, Balvenie, Caol);

        Set(tasting, [Keep(tasting.Drams[0]), Keep(tasting.Drams[1])]).Succeeded();

        Assert.Null(tasting.Thread);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    public void A_Line_up_has_two_to_six_Drams(int count)
    {
        var bottles = Enumerable
            .Range(1, count)
            .Select(number => Offered.Whisky($"Bottle {number}"))
            .ToArray();

        AssertRefused(TastingsErrors.BottleCountOutOfRange, [.. bottles.Select(Pour)], bottles);
    }

    [Fact]
    public void A_Bottle_is_poured_only_once()
    {
        AssertRefused(TastingsErrors.BottleRepeated, _ => [Pour(Caol), Pour(Caol)], Caol);
        AssertRefused(
            TastingsErrors.BottleRepeated,
            drams => [Keep(drams[0]), Pour(Aberlour)],
            Aberlour
        );
        AssertRefused(TastingsErrors.BottleRepeated, drams => [Keep(drams[1]), Keep(drams[1])]);
    }

    [Fact]
    public void A_Dram_that_is_no_longer_in_the_Line_up_is_gone()
    {
        var other = Suggested(Aberlour, Balvenie).Drams[0];

        AssertRefused(TastingsErrors.DramGone, drams => [Keep(drams[0]), Keep(other)]);
    }

    [Fact]
    public void A_new_Bottle_is_a_Whisky_of_this_Cabinet_that_is_not_Finished()
    {
        BottleOnOffer[] unsuitable =
        [
            Caol with
            {
                Cabinet = CabinetId.NewRandom(),
            },
            Caol with
            {
                IsFinished = true,
            },
            Caol with
            {
                SpiritCategory = SpiritCategory.Rum,
            },
        ];

        foreach (var bottle in unsuitable)
        {
            AssertRefused(
                TastingsErrors.BottleNotSuitable,
                drams => [Keep(drams[0]), Pour(bottle)],
                bottle
            );
        }

        AssertRefused(TastingsErrors.BottleNotSuitable, drams => [Keep(drams[0]), Pour(Caol)]);
    }

    [Fact]
    public void An_Off_menu_Bottle_may_be_added()
    {
        var offMenu = Caol with { IsOffMenu = true };
        var tasting = Suggested(Aberlour, Balvenie);

        Set(tasting, [Keep(tasting.Drams[0]), Pour(offMenu)], offMenu).Succeeded();

        Assert.Equal(["Aberlour", "Caol Ila"], Offered.Names(tasting));
    }

    [Fact]
    public void An_entry_names_a_Dram_or_a_Bottle_and_not_both()
    {
        var neither = LineUpEntry.Of(dram: null, bottle: null);
        var both = LineUpEntry.Of(DramId.NewRandom(), BottleId.NewRandom());

        Assert.True(neither.IsFailure(out var refusedNeither, out _));
        Assert.True(both.IsFailure(out var refusedBoth, out _));
        Assert.Equal(TastingsErrors.LineUpEntryInvalid, refusedNeither);
        Assert.Equal(TastingsErrors.LineUpEntryInvalid, refusedBoth);
    }

    [Fact]
    public void A_completed_Tasting_keeps_its_Line_up()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        tasting.Complete(favourite: null, Offered.Now).Succeeded();
        var drams = tasting.Drams;

        var refused = Set(tasting, [Keep(drams[1]), Keep(drams[0])]);

        Assert.True(refused.IsFailure(out var error));
        Assert.Equal(TastingsErrors.AlreadyCompleted, error);
        Assert.Equal(drams, tasting.Drams);
        Assert.Equal("Thread", tasting.Thread);
    }

    [Fact]
    public void Completing_records_the_moment_and_the_Favourite()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var favourite = tasting.Drams[1].Id;

        tasting.Complete(favourite, Offered.Now).Succeeded();

        Assert.Equal((Offered.Now, favourite), (tasting.CompletedAt, tasting.Favourite));
    }

    [Fact]
    public void Completing_again_keeps_the_first_moment_and_may_change_the_Favourite()
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var (first, second) = (tasting.Drams[0].Id, tasting.Drams[1].Id);
        tasting.Complete(favourite: null, Offered.Now).Succeeded();
        Assert.Null(tasting.Favourite);

        tasting.Complete(first, Offered.Now.AddHours(1)).Succeeded();
        tasting.Complete(second, Offered.Now.AddHours(2)).Succeeded();
        tasting.Complete(favourite: null, Offered.Now.AddHours(3)).Succeeded();

        Assert.Equal((Offered.Now, second), (tasting.CompletedAt, tasting.Favourite));
    }

    [Fact]
    public void The_Favourite_is_one_of_the_Drams()
    {
        var tasting = Suggested(Aberlour, Balvenie);

        var refused = tasting.Complete(DramId.NewRandom(), Offered.Now);

        Assert.True(refused.IsFailure(out var error));
        Assert.Equal(TastingsErrors.FavouriteUnknown, error);
        Assert.Null(tasting.CompletedAt);
        Assert.Null(tasting.Favourite);
    }

    private static Tasting Suggested(params BottleOnOffer[] bottles) =>
        Offered.Suggested([.. bottles.Select(bottle => (bottle, Offered.Dram(bottle)))]);

    private static LineUpEntry Keep(Dram dram) => LineUpEntry.Of(dram.Id, bottle: null).Succeeded();

    private static LineUpEntry Pour(BottleOnOffer bottle) =>
        LineUpEntry.Of(dram: null, bottle.Id).Succeeded();

    private static Result Set(
        Tasting tasting,
        IReadOnlyList<LineUpEntry> entries,
        params BottleOnOffer[] bottles
    ) => tasting.SetLineUp(entries, bottles);

    private static void AssertRefused(
        Error expected,
        IReadOnlyList<LineUpEntry> entries,
        params BottleOnOffer[] bottles
    ) => AssertRefused(expected, _ => entries, bottles);

    private static void AssertRefused(
        Error expected,
        Func<IReadOnlyList<Dram>, IReadOnlyList<LineUpEntry>> entries,
        params BottleOnOffer[] bottles
    )
    {
        var tasting = Suggested(Aberlour, Balvenie);
        var drams = tasting.Drams;

        var refused = Set(tasting, entries(drams), bottles);

        Assert.True(refused.IsFailure(out var error));
        Assert.Equal(expected, error);
        Assert.Equal(drams, tasting.Drams);
        Assert.Equal("Thread", tasting.Thread);
    }
}
