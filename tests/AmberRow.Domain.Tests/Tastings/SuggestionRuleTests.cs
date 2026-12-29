namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain.Tastings;

public sealed class SuggestionRuleTests
{
    private static readonly BottleOnOffer Oban = Offered.Whisky("Oban 14");
    private static readonly BottleOnOffer Talisker = Offered.Whisky("Talisker 10");

    private static readonly TastingSuggestion Answer = new(
        "Titel",
        "Faden",
        [Offered.Dram(Oban), Offered.Dram(Talisker)]
    );

    public static TheoryData<TastingSuggestion, SuggestionRule> Broken =>
        new()
        {
            {
                Answer with
                {
                    Drams = [Offered.Dram(Oban), Offered.Dram(Offered.Whisky("Fremd"))],
                },
                SuggestionRule.OnlyOfferedBottles
            },
            {
                Answer with
                {
                    Drams = [Offered.Dram(Oban), Offered.Dram(Talisker) with { Bottle = null }],
                },
                SuggestionRule.OnlyOfferedBottles
            },
            {
                Answer with
                {
                    Drams = [Offered.Dram(Oban), Offered.Dram(Talisker) with { Story = " " }],
                },
                SuggestionRule.EveryDramDescribed
            },
            {
                Answer with
                {
                    Drams = [Offered.Dram(Oban), Offered.Dram(Oban)],
                },
                SuggestionRule.NoBottleTwice
            },
            { Answer with { Drams = [Offered.Dram(Oban)] }, SuggestionRule.AsManyDramsAsAsked },
            { Answer with { Title = " " }, SuggestionRule.TitleOfAllowedLength },
            { Answer with { Thread = new string('t', 501) }, SuggestionRule.ThreadOfAllowedLength },
        };

    [Theory]
    [MemberData(nameof(Broken))]
    public void A_refused_answer_names_the_rule_it_breaks(
        TastingSuggestion suggestion,
        SuggestionRule rule
    ) => Assert.Equal(rule, RuleBrokenBy(suggestion));

    [Fact]
    public void An_answer_within_the_rules_breaks_none() => Assert.Null(RuleBrokenBy(Answer));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void No_Wish_can_be_wished(string? wish) =>
        Assert.True(Tasting.CanBeWished(wish).IsSuccess);

    [Fact]
    public void A_Wish_has_at_most_200_characters()
    {
        Assert.True(Tasting.CanBeWished(new string('w', 200)).IsSuccess);
        Assert.True(Tasting.CanBeWished(new string('w', 201)).IsFailure(out var refused));
        Assert.Equal(TastingsErrors.WishTooLong, refused);
    }

    [Fact]
    public void As_many_suitable_Bottles_as_Drams_are_enough()
    {
        Assert.True(Tasting.CanBePouredFrom(suitableBottles: 3, count: 3).IsSuccess);
        Assert.True(Tasting.CanBePouredFrom(2, 3).IsFailure(out var refused));
        Assert.Equal(TastingsErrors.TooFewBottles, refused);
    }

    [Fact]
    public void A_Dram_loses_only_the_link_to_a_Bottle_that_is_gone()
    {
        var tasting = Offered.Suggested(
            (Oban, Offered.Dram(Oban)),
            (Talisker, Offered.Dram(Talisker))
        );

        tasting.UnlinkBottlesOtherThan([Talisker]);

        Assert.Equal([null, Talisker.Id], tasting.Drams.Select(dram => dram.Bottle).ToArray());
        Assert.Equal(["Oban 14", "Talisker 10"], Offered.Names(tasting));
    }

    private static SuggestionRule? RuleBrokenBy(TastingSuggestion suggestion) =>
        Tasting.RuleBrokenBy(suggestion, Offered.Cabinet, count: 2, [Oban, Talisker]);
}
