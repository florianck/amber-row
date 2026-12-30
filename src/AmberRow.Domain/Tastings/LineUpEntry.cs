namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;

public sealed record LineUpEntry
{
    private LineUpEntry(DramId? dram, BottleId? bottle)
    {
        Dram = dram;
        Bottle = bottle;
    }

    public DramId? Dram { get; }

    public BottleId? Bottle { get; }

    public static Result<LineUpEntry> Of(DramId? dram, BottleId? bottle) =>
        (dram is null) == (bottle is null)
            ? TastingsErrors.LineUpEntryInvalid
            : new LineUpEntry(dram, bottle);
}
