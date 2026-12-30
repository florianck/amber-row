namespace AmberRow.Api.Tastings;

using AmberRow.Api.Photos;
using AmberRow.Application.Tastings;
using AmberRow.Domain.Tastings;

internal sealed record Dram
{
    public required Guid Id { get; init; }

    public required Guid? BottleId { get; init; }

    public required bool Available { get; init; }

    public required string? PhotoUrl { get; init; }

    public required string Name { get; init; }

    public required string? Producer { get; init; }

    public required string? Style { get; init; }

    public required string? Country { get; init; }

    public required string? Region { get; init; }

    public required int? AgeInYears { get; init; }

    public required decimal? AlcoholByVolume { get; init; }

    public required Smoke? Smoke { get; init; }

    public required Richness? Richness { get; init; }

    public required string? Story { get; init; }

    public required string? Nose { get; init; }

    public required string? Palate { get; init; }

    public required string? Finish { get; init; }

    public static Dram From(DramDetails dram, PhotoAddresses photos) =>
        new()
        {
            Id = dram.Id.Value,
            BottleId = dram.Bottle?.Value,
            Available = dram.Available,
            PhotoUrl = photos.Of(dram.MainPhoto),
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
