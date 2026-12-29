namespace AmberRow.Domain.Tastings;

internal static class TastingOrder
{
    private const decimal HighStrength = 50;
    private const decimal AssumedAlcoholByVolume = 43;

    public static IEnumerable<PlannedDram> Sorted(IEnumerable<PlannedDram> drams) =>
        drams
            .OrderBy(Group)
            .ThenBy(dram => dram.Richness ?? Richness.Medium)
            .ThenBy(Strength)
            .ThenBy(dram => dram.Bottle.AgeInYears is null)
            .ThenBy(dram => dram.Bottle.AgeInYears)
            .ThenBy(dram => dram.Bottle.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(dram => dram.Bottle.Id.Value);

    private static int Group(PlannedDram dram) =>
        (dram.Smoke ?? Smoke.None, Strength(dram) >= HighStrength) switch
        {
            (Smoke.Clear, false) => 4,
            (Smoke.Clear, true) => 5,
            (_, true) => 3,
            (Smoke.Light, false) => 2,
            _ => 1,
        };

    private static decimal Strength(PlannedDram dram) =>
        dram.Bottle.AlcoholByVolume ?? AssumedAlcoholByVolume;
}
