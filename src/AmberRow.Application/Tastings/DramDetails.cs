namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Tastings;

public sealed record DramDetails
{
    public required DramId Id { get; init; }

    public BottleId? Bottle { get; init; }

    public required bool Available { get; init; }

    public PhotoKey? MainPhoto { get; init; }

    public required string Name { get; init; }

    public string? Producer { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public Smoke? Smoke { get; init; }

    public Richness? Richness { get; init; }

    public string? Story { get; init; }

    public string? Nose { get; init; }

    public string? Palate { get; init; }

    public string? Finish { get; init; }

    internal static DramDetails Of(Dram dram, BottleOnTheShelf? bottle) =>
        new()
        {
            Id = dram.Id,
            Bottle = bottle?.Id,
            Available = bottle is { IsFinished: false },
            MainPhoto = bottle?.MainPhoto,
            Name = dram.Name,
            Producer = dram.Producer,
            Style = dram.Style,
            Country = dram.Country,
            Region = dram.Region,
            AgeInYears = dram.AgeInYears,
            AlcoholByVolume = dram.AlcoholByVolume,
            Smoke = dram.Smoke,
            Richness = dram.Richness,
            Story = dram.Story,
            Nose = dram.Nose,
            Palate = dram.Palate,
            Finish = dram.Finish,
        };
}
