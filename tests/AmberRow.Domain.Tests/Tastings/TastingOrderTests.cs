namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Tastings;
using AmberRow.Domain.Tests.Testing;

public sealed class TastingOrderTests
{
    public static TheoryData<Poured, Poured> EarlierBeforeLater =>
        new()
        {
            // group 1 before group 2
            { new(Smoke.None, 46), new(Smoke.Light, 40) },
            // group 2 before group 3
            { new(Smoke.Light, 49.9), new(Smoke.None, 50) },
            // group 3 before group 4
            { new(Smoke.None, 57), new(Smoke.Clear, 43) },
            { new(Smoke.Light, 57), new(Smoke.Clear, 43) },
            // group 4 before group 5
            { new(Smoke.Clear, 49.9), new(Smoke.Clear, 50) },
            // 50 % counts as high strength
            { new(Smoke.None, 49.9, Richness.Rich), new(Smoke.None, 50, Richness.Light) },
            // strength beats light smoke and richness
            { new(Smoke.Light, 40, Richness.Rich), new(Smoke.None, 60, Richness.Light) },
            // group 3 holds unsmoky and lightly smoky alike
            { new(Smoke.Light, 55, Richness.Light), new(Smoke.None, 55, Richness.Rich) },
            // richness beats age: an old delicate one before a young rich one
            {
                new(Abv: 40, Richness: Richness.Light, Age: 30),
                new(Richness: Richness.Rich, Age: 5)
            },
            // richness beats ABV
            { new(Abv: 46, Richness: Richness.Light), new(Abv: 40) },
            { new(Abv: 46), new(Abv: 40, Richness: Richness.Rich) },
            // ABV beats age
            { new(Abv: 40, Age: 25), new(Abv: 46, Age: 8) },
            // age, then known ages before missing ones
            { new(Age: 8), new(Age: 18) },
            { new(Age: 30), new(Age: null) },
        };

    [Theory]
    [MemberData(nameof(EarlierBeforeLater))]
    public void The_gentler_Dram_is_poured_first(Poured earlier, Poured later)
    {
        var first = Offered.Whisky("Zulu", (decimal)earlier.Abv, earlier.Age);
        var second = Offered.Whisky("Alpha", (decimal)later.Abv, later.Age);

        var tasting = Offered.Suggested(
            (second, Offered.Dram(second, later.Smoke, later.Richness)),
            (first, Offered.Dram(first, earlier.Smoke, earlier.Richness))
        );

        Assert.Equal(["Zulu", "Alpha"], Offered.Names(tasting));
    }

    [Theory]
    [InlineData(42.9, true)]
    [InlineData(43.1, false)]
    public void A_missing_ABV_sorts_as_43_and_stays_missing(double abv, bool knownFirst)
    {
        var known = Offered.Whisky("Known", (decimal)abv);
        var unknown = Offered.Whisky("Unknown", abv: null);

        var tasting = Offered.Suggested(
            (unknown, Offered.Dram(unknown)),
            (known, Offered.Dram(known))
        );

        Assert.Equal(
            knownFirst ? ["Known", "Unknown"] : ["Unknown", "Known"],
            Offered.Names(tasting)
        );
        Assert.Null(tasting.Drams.Single(dram => dram.Name == "Unknown").AlcoholByVolume);
    }

    [Fact]
    public void At_the_assumed_43_a_missing_ABV_ties_and_the_name_decides()
    {
        var tasting = ByHand(Offered.Whisky("Beta", 43), Offered.Whisky("Alpha", abv: null));

        Assert.Equal(["Alpha", "Beta"], Offered.Names(tasting));
    }

    [Fact]
    public void Equal_Drams_are_ordered_by_name_regardless_of_case()
    {
        var tasting = ByHand(Offered.Whisky("Balvenie"), Offered.Whisky("ardbeg"));

        Assert.Equal(["ardbeg", "Balvenie"], Offered.Names(tasting));
    }

    [Fact]
    public void Drams_of_the_same_name_are_ordered_by_their_Bottle()
    {
        var first = Offered.Whisky("Twin", id: 1);
        var second = Offered.Whisky("Twin", id: 2);

        var tasting = ByHand(second, first);

        Assert.Equal((BottleId?[])[first.Id, second.Id], tasting.Drams.Select(dram => dram.Bottle));
    }

    [Fact]
    public void Lined_up_by_hand_the_missing_traits_count_as_unsmoky_and_medium()
    {
        var tasting = ByHand(
            Offered.Whisky("Strong", 58),
            Offered.Whisky("Old", 43, age: 18),
            Offered.Whisky("Young", 43, age: 10),
            Offered.Whisky("Soft", 40)
        );

        Assert.Equal(["Soft", "Young", "Old", "Strong"], Offered.Names(tasting));
    }

    [Fact]
    public void Every_offered_and_suggested_order_gives_the_same_Line_up()
    {
        (BottleOnOffer Bottle, SuggestedDram Dram)[] mixed =
        [
            Pour(
                Offered.Whisky("Peat at cask strength", abv: 58, age: null),
                Smoke.Clear,
                Richness.Light
            ),
            Pour(Offered.Whisky("Peat", abv: 46, age: 10), Smoke.Clear, Richness.Light),
            Pour(Offered.Whisky("Sherry bomb", abv: 46, age: 5), Smoke.None, Richness.Rich),
            Pour(Offered.Whisky("Old and delicate", abv: 40, age: 30), Smoke.None, Richness.Light),
            Pour(Offered.Whisky("No age", abv: 40, age: null), Smoke.None, Richness.Light),
            Pour(Offered.Whisky("No ABV", abv: null, age: null), Smoke.None, Richness.Light),
        ];
        string[] expected =
        [
            "Old and delicate",
            "No age",
            "No ABV",
            "Sherry bomb",
            "Peat",
            "Peat at cask strength",
        ];

        Assert.All(Permutations(mixed), permutation =>
            Assert.Equal(expected, Offered.Names(Offered.Suggested(permutation)))
        );
    }

    private static (BottleOnOffer, SuggestedDram) Pour(
        BottleOnOffer bottle,
        Smoke smoke,
        Richness richness
    ) => (bottle, Offered.Dram(bottle, smoke, richness));

    private static IEnumerable<T[]> Permutations<T>(T[] items) =>
        items.Length <= 1
            ? [items]
            : items.SelectMany(
                (item, index) =>
                    Permutations<T>([.. items[..index], .. items[(index + 1)..]])
                        .Select(rest => (T[])[item, .. rest])
            );

    private static Tasting ByHand(params BottleOnOffer[] bottles) =>
        Tasting
            .ByHand(Offered.Cabinet, byAMember: true, "Title", tasters: 4, bottles, Offered.Now)
            .Succeeded();
}
