namespace AmberRow.Domain.Tastings;

internal sealed record PlannedDram(BottleOnOffer Bottle)
{
    public Smoke? Smoke { get; init; }

    public Richness? Richness { get; init; }

    public string? Story { get; init; }

    public string? Nose { get; init; }

    public string? Palate { get; init; }

    public string? Finish { get; init; }
}
