namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Domain.Tests.Testing;

public sealed class SuggestedTastingTests
{
    private static readonly BottleOnOffer Lagavulin = Offered.Whisky("Lagavulin 16", 43, 16) with
    {
        Region = "Islay",
        Description = "Aus dem Barschrank.",
        Nose = "Aus dem Barschrank.",
    };

    private static readonly BottleOnOffer Glenkinchie = Offered.Whisky("Glenkinchie 12", 43, 12);

    private static readonly BottleOnOffer Unchosen = Offered.Whisky("Oban 14");

    private static readonly SuggestedDram Smoky = new(
        Lagavulin.Id,
        Smoke.Clear,
        Richness.Rich,
        " Am Lagerfeuer. ",
        " Rauch? ",
        " Salz? ",
        " Lang? "
    );

    private static readonly SuggestedDram Gentle = Offered.Dram(Glenkinchie);

    private static readonly TastingSuggestion Answer = new(
        " Ans Lagerfeuer ",
        " Erst sanft. ",
        [Smoky, Gentle]
    );

    [Fact]
    public void The_Tasting_takes_Claudes_texts_and_traits_and_the_Bottles_facts_in_our_order()
    {
        var tasting = Suggest(Answer).Succeeded();

        Assert.Equal("Ans Lagerfeuer", tasting.Title);
        Assert.Equal("Erst sanft.", tasting.Thread);
        Assert.Equal(4, tasting.Tasters);
        Assert.Equal(Offered.Now, tasting.CreatedAt);
        Assert.Equal(Offered.Cabinet, tasting.Cabinet);
        Assert.Equal(["Glenkinchie 12", "Lagavulin 16"], Offered.Names(tasting));
        var dram = tasting.Drams[1];
        Assert.Equal(Lagavulin.Id, dram.Bottle);
        Assert.Equal("Islay", dram.Region);
        Assert.Equal(16, dram.AgeInYears);
        Assert.Equal(Smoke.Clear, dram.Smoke);
        Assert.Equal(Richness.Rich, dram.Richness);
        Assert.Equal("Am Lagerfeuer.", dram.Story);
        Assert.Equal("Rauch?", dram.Nose);
        Assert.Equal("Salz?", dram.Palate);
        Assert.Equal("Lang?", dram.Finish);
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public void A_blank_thread_is_no_thread(string thread) =>
        Assert.Null(Suggest(Answer with { Thread = thread }).Succeeded().Thread);

    [Fact]
    public void Texts_at_their_limits_are_accepted()
    {
        var dram = Gentle with
        {
            Story = $" {new string('s', 2000)} ",
            Nose = new string('n', 500),
            Palate = new string('p', 500),
            Finish = new string('f', 500),
        };

        var tasting = Suggest(
                new($" {new string('t', 80)} ", $" {new string('a', 500)} ", [Smoky, dram])
            )
            .Succeeded();

        Assert.Equal(2, tasting.Drams.Count);
    }

    public static TheoryData<TastingSuggestion> Unusable =>
        new()
        {
            { Answer with { Title = " " } },
            { Answer with { Title = new string('x', 81) } },
            { Answer with { Thread = new string('x', 501) } },
            { Answer with { Drams = [Smoky] } },
            { Answer with { Drams = [Smoky, Gentle, Offered.Dram(Unchosen)] } },
            { Answer with { Drams = [Smoky, Smoky] } },
            { Answer with { Drams = [Smoky, Gentle, Gentle] } },
            With(Gentle with { Bottle = null }),
            With(Gentle with { Bottle = BottleId.NewRandom() }),
            With(Gentle with { Smoke = (Smoke)3 }),
            With(Gentle with { Richness = (Richness)3 }),
            With(Gentle with { Story = " " }),
            With(Gentle with { Nose = " " }),
            With(Gentle with { Palate = " " }),
            With(Gentle with { Finish = " " }),
            With(Gentle with { Story = new string('x', 2001) }),
            With(Gentle with { Nose = new string('x', 501) }),
            With(Gentle with { Palate = new string('x', 501) }),
            With(Gentle with { Finish = new string('x', 501) }),
        };

    [Theory]
    [MemberData(nameof(Unusable))]
    public void An_answer_that_breaks_a_rule_is_refused_as_a_whole(TastingSuggestion answer) =>
        Assert.Equal(TastingsErrors.SuggestionFailed, Suggest(answer).Failed());

    public static TheoryData<BottleOnOffer> Unsuitable =>
        new()
        {
            { Glenkinchie with { IsFinished = true } },
            { Glenkinchie with { IsOffMenu = true } },
            { Glenkinchie with { SpiritCategory = SpiritCategory.Rum } },
            { Glenkinchie with { Cabinet = CabinetId.NewRandom() } },
        };

    [Theory]
    [MemberData(nameof(Unsuitable))]
    public void A_Bottle_that_may_not_be_suggested_is_refused(BottleOnOffer bottle) =>
        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Suggest(Answer, offered: [Lagavulin, bottle]).Failed()
        );

    [Theory]
    [InlineData(0, 2, "tastings.tasters-out-of-range")]
    [InlineData(21, 2, "tastings.tasters-out-of-range")]
    [InlineData(0, 7, "tastings.tasters-out-of-range")]
    [InlineData(4, 1, "tastings.bottle-count-out-of-range")]
    [InlineData(4, 7, "tastings.bottle-count-out-of-range")]
    public void What_was_asked_for_has_to_be_within_the_limits(
        int tasters,
        int count,
        string code
    ) => Assert.Equal(code, Suggest(Answer, tasters: tasters, count: count).Failed().Code);

    private static TheoryDataRow<TastingSuggestion> With(SuggestedDram second) =>
        new(Answer with { Drams = [Smoky, second] });

    private static Result<Tasting> Suggest(
        TastingSuggestion answer,
        IReadOnlyList<BottleOnOffer>? offered = null,
        int tasters = 4,
        int count = 2
    ) =>
        Tasting.Suggested(
            Offered.Cabinet,
            tasters,
            count,
            offered ?? [Lagavulin, Glenkinchie, Unchosen],
            answer,
            Offered.Now
        );
}
