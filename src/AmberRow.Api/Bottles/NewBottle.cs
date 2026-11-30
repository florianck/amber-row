namespace AmberRow.Api.Bottles;

using AmberRow.Domain.Bottles;

internal sealed record NewBottle
{
    public required string Name { get; init; }

    public string? Producer { get; init; }

    public SpiritCategory? SpiritCategory { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public int? VolumeInMillilitres { get; init; }

    public string? PrivateNote { get; init; }

    public string? Photo { get; init; }

    public BottleTexts[] Texts { get; init; } = [];

    public BottleDraft ToDraft() =>
        new()
        {
            Name = Name,
            Producer = Producer,
            SpiritCategory = SpiritCategory?.ToDomain(),
            Style = Style,
            Country = Country,
            Region = Region,
            AgeInYears = AgeInYears,
            AlcoholByVolume = AlcoholByVolume,
            VolumeInMillilitres = VolumeInMillilitres,
            PrivateNote = PrivateNote,
            Photo = Photo,
            Texts = [.. Texts.Select(texts => texts.ToDomain())],
        };
}
