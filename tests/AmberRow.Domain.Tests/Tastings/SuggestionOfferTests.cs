namespace AmberRow.Domain.Tests.Tastings;

using System.Globalization;
using AmberRow.Domain.Tastings;

public sealed class SuggestionOfferTests
{
    [Fact]
    public void A_small_Cabinet_is_offered_whole()
    {
        var bottles = Whiskies(40, "Speyside");

        Assert.Equivalent(bottles, Drawn(bottles, AsTheyCome), strict: true);
    }

    [Fact]
    public void A_large_Cabinet_is_offered_in_forty_different_Bottles() =>
        Assert.Equal(40, Drawn(Whiskies(90, "Speyside"), AsTheyCome).Distinct().Count());

    [Fact]
    public void A_Bottle_that_cannot_be_suggested_takes_no_place()
    {
        var offMenu = Whiskies(10, "Speyside").Select(bottle => bottle with { IsOffMenu = true });
        var suitable = Whiskies(40, "Speyside");

        Assert.Equivalent(suitable, Drawn([.. offMenu, .. suitable], AsTheyCome), strict: true);
    }

    [Fact]
    public void Every_region_of_every_country_gets_a_turn_before_one_gets_another()
    {
        var islay = Offered.Whisky("Lagavulin") with { Country = "GB", Region = "Islay" };
        var japan = Offered.Whisky("Yoichi") with { Country = "JP" };

        var drawn = Drawn([.. Whiskies(60, "Speyside"), islay, japan], AsTheyCome);

        Assert.Contains(islay, drawn);
        Assert.Contains(japan, drawn);
    }

    [Fact]
    public void The_spelling_of_a_region_makes_no_new_region()
    {
        var other = Offered.Whisky("Yoichi") with { Country = "JP" };
        var shouted = Whiskies(40, "SPEYSIDE");

        var drawn = Drawn([.. Whiskies(40, "Speyside"), .. shouted, other], AsTheyCome);

        Assert.Equal(39, drawn.Count(bottle => bottle.Region != null));
        Assert.DoesNotContain(drawn, shouted.Contains);
    }

    [Fact]
    public void Chance_decides_which_Bottles_of_a_region_are_offered()
    {
        var bottles = Whiskies(80, "Speyside");

        Assert.Equal(bottles[..40], Drawn(bottles, AsTheyCome));
        Assert.Equal(bottles[40..].Reverse(), Drawn(bottles, tickets => tickets.Reverse()));
    }

    [Theory]
    [InlineData("Sherry", null, null, null, 3)]
    [InlineData(null, "Smoke", null, null, 3)]
    [InlineData(null, null, "Salt", null, 3)]
    [InlineData(null, null, null, "Long", 3)]
    [InlineData(null, " ", "", null, 1)]
    public void A_Bottle_with_something_to_tell_has_three_times_the_chance(
        string? description,
        string? nose,
        string? palate,
        string? finish,
        int chances
    )
    {
        var bottle = Offered.Whisky("Talisker") with
        {
            Description = description,
            Nose = nose,
            Palate = palate,
            Finish = finish,
        };
        var tickets = 0;

        var drawn = Drawn([bottle], offered => tickets = offered.Length);

        Assert.Equal(chances, tickets);
        Assert.Equal([bottle], drawn);
    }

    private static void AsTheyCome(Span<BottleOnOffer> tickets)
    {
        // A shuffle that leaves the tickets as they lie, so the outcome is known.
    }

    private static IReadOnlyList<BottleOnOffer> Drawn(
        IReadOnlyList<BottleOnOffer> bottles,
        Action<Span<BottleOnOffer>> shuffle
    ) => SuggestionOffer.Draw(bottles, shuffle);

    private static BottleOnOffer[] Whiskies(int count, string region) =>
        [
            .. Enumerable
                .Range(0, count)
                .Select(number =>
                    Offered.Whisky(number.ToString(CultureInfo.InvariantCulture)) with
                    {
                        Country = "GB",
                        Region = region,
                    }
                ),
        ];
}
