namespace AmberRow.Domain.Bottles;

using AmberRow.Domain.Cabinets;

public sealed record BottleChanges
{
    public BottleDraft? Draft { get; init; }

    public bool? OffMenu { get; init; }

    public bool? Finished { get; init; }

    public bool OpenNext { get; init; }

    public CabinetId? Cabinet { get; init; }
}
