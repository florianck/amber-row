namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Domain.Tests.Testing;

public sealed class TastingByHandTests
{
    private static readonly BottleOnOffer Lagavulin = Offered.Whisky("Lagavulin 16", 43, 16) with
    {
        Producer = "Lagavulin",
        Style = "Single Malt",
        Country = "GB",
        Region = "Islay",
        Description = "Ein Klassiker.",
        Nose = "Rauch",
        Palate = "Salz",
        Finish = "Lang",
    };

    private static readonly BottleOnOffer Glenkinchie = Offered.Whisky("Glenkinchie 12", 43, 12);

    [Fact]
    public void The_Tasting_copies_the_facts_and_texts_of_each_Bottle_without_traits()
    {
        var tasting = ByHand([Lagavulin, Glenkinchie], "  Freitagabend ", tasters: 5).Succeeded();

        Assert.Equal(Offered.Cabinet, tasting.Cabinet);
        Assert.Equal("Freitagabend", tasting.Title);
        Assert.Null(tasting.Thread);
        Assert.Equal(5, tasting.Tasters);
        Assert.Equal(Offered.Now, tasting.CreatedAt);
        Assert.NotEqual(Guid.Empty, tasting.Id.Value);
        Assert.Equal([0, 1], tasting.Drams.Select(dram => dram.Position));
        Assert.Equal(2, tasting.Drams.Select(dram => dram.Id).Distinct().Count());
        var dram = tasting.Drams[1];
        Assert.NotEqual(Guid.Empty, dram.Id.Value);
        Assert.Equal(Lagavulin.Id, dram.Bottle);
        Assert.Equal("Lagavulin 16", dram.Name);
        Assert.Equal("Lagavulin", dram.Producer);
        Assert.Equal("Single Malt", dram.Style);
        Assert.Equal("GB", dram.Country);
        Assert.Equal("Islay", dram.Region);
        Assert.Equal(16, dram.AgeInYears);
        Assert.Equal(43, dram.AlcoholByVolume);
        Assert.Null(dram.Smoke);
        Assert.Null(dram.Richness);
        Assert.Equal("Ein Klassiker.", dram.Story);
        Assert.Equal("Rauch", dram.Nose);
        Assert.Equal("Salz", dram.Palate);
        Assert.Equal("Lang", dram.Finish);
    }

    [Fact]
    public void An_Off_menu_Bottle_may_be_poured()
    {
        var tasting = ByHand([Lagavulin, Glenkinchie with { IsOffMenu = true }]);

        Assert.Equal(2, tasting.Succeeded().Drams.Count);
    }

    [Fact]
    public void Someone_who_is_not_a_Member_finds_nothing()
    {
        var refused = Tasting.ByHand(
            Offered.Cabinet,
            byAMember: false,
            "Title",
            tasters: 4,
            [Lagavulin, Glenkinchie],
            Offered.Now
        );

        Assert.Equal(TastingsErrors.NotFound, refused.Failed());
    }

    [Theory]
    [InlineData(1, true)]
    [InlineData(80, true)]
    [InlineData(0, false)]
    [InlineData(81, false)]
    public void A_title_has_1_to_80_characters(int length, bool accepted)
    {
        var result = ByHand([Lagavulin, Glenkinchie], $" {new string('x', length)} ");

        AssertOutcome(accepted, TastingsErrors.TitleInvalid, result);
    }

    [Theory]
    [InlineData(0, false)]
    [InlineData(1, true)]
    [InlineData(20, true)]
    [InlineData(21, false)]
    public void A_Tasting_is_for_1_to_20_Tasters(int tasters, bool accepted)
    {
        var result = ByHand([Lagavulin, Glenkinchie], tasters: tasters);

        AssertOutcome(accepted, TastingsErrors.TastersOutOfRange, result);
    }

    [Theory]
    [InlineData(1, false)]
    [InlineData(2, true)]
    [InlineData(6, true)]
    [InlineData(7, false)]
    public void A_Line_up_has_2_to_6_Drams(int count, bool accepted)
    {
        var result = ByHand([
            .. Enumerable.Range(1, count).Select(n => Offered.Whisky($"Malt {n}")),
        ]);

        AssertOutcome(accepted, TastingsErrors.BottleCountOutOfRange, result);
    }

    [Fact]
    public void A_Bottle_is_poured_once() =>
        Assert.Equal(
            TastingsErrors.BottleRepeated,
            ByHand([Lagavulin, Glenkinchie, Lagavulin]).Failed()
        );

    public static TheoryData<BottleOnOffer> Unsuitable =>
        new()
        {
            { Glenkinchie with { IsFinished = true } },
            { Glenkinchie with { SpiritCategory = SpiritCategory.Gin } },
            { Glenkinchie with { Cabinet = CabinetId.NewRandom() } },
        };

    [Theory]
    [MemberData(nameof(Unsuitable))]
    public void A_Finished_foreign_or_other_spirit_is_refused(BottleOnOffer bottle) =>
        Assert.Equal(TastingsErrors.BottleNotSuitable, ByHand([Lagavulin, bottle]).Failed());

    private static void AssertOutcome(bool accepted, Error refusal, Result<Tasting> result)
    {
        if (accepted)
        {
            result.Succeeded();
        }
        else
        {
            Assert.Equal(refusal, result.Failed());
        }
    }

    private static Result<Tasting> ByHand(
        IReadOnlyList<BottleOnOffer> bottles,
        string title = "Title",
        int tasters = 4
    ) => Tasting.ByHand(Offered.Cabinet, byAMember: true, title, tasters, bottles, Offered.Now);
}
