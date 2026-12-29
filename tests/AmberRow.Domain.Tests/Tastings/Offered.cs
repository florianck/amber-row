namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Domain.Tests.Testing;

internal static class Offered
{
    public static readonly CabinetId Cabinet = CabinetId.NewRandom();

    public static readonly DateTimeOffset Now = new(2026, 12, 29, 20, 0, 0, TimeSpan.Zero);

    public static BottleOnOffer Whisky(
        string name,
        decimal? abv = 43,
        int? age = null,
        int id = 0
    ) =>
        new()
        {
            Id = id == 0 ? BottleId.NewRandom() : new BottleId(new Guid(id, 0, 0, new byte[8])),
            Cabinet = Cabinet,
            SpiritCategory = SpiritCategory.Whisky,
            Name = name,
            AlcoholByVolume = abv,
            AgeInYears = age,
        };

    public static SuggestedDram Dram(
        BottleOnOffer bottle,
        Smoke smoke = Smoke.None,
        Richness richness = Richness.Medium
    ) => new(bottle.Id, smoke, richness, "Story", "Nose?", "Palate?", "Finish?");

    public static Tasting Suggested(params (BottleOnOffer Bottle, SuggestedDram Dram)[] drams) =>
        Tasting
            .Suggested(
                Cabinet,
                tasters: 4,
                drams.Length,
                [.. drams.Select(dram => dram.Bottle)],
                new TastingSuggestion("Title", "Thread", [.. drams.Select(dram => dram.Dram)]),
                Now
            )
            .Succeeded();

    public static string[] Names(Tasting tasting) => [.. tasting.Drams.Select(dram => dram.Name)];
}
