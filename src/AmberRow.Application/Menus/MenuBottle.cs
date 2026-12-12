namespace AmberRow.Application.Menus;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;

public sealed record MenuBottle
{
    public required BottleId Id { get; init; }

    public required string Name { get; init; }

    public string? Producer { get; init; }

    public required SpiritCategory SpiritCategory { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public int? VolumeInMillilitres { get; init; }

    public IReadOnlyList<PhotoKey> Photos { get; init; } = [];

    public PhotoKey? MainPhoto => Photos is [var main, ..] ? main : null;

    public string? Description { get; init; }

    public string? Nose { get; init; }

    public string? Palate { get; init; }

    public string? Finish { get; init; }
}
