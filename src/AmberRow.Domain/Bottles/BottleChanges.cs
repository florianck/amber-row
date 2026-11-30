namespace AmberRow.Domain.Bottles;

public sealed record BottleChanges
{
    public BottleDraft? Draft { get; init; }

    public bool? OffMenu { get; init; }

    public bool? Finished { get; init; }
}
