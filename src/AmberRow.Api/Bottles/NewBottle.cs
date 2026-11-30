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

    public Domain.Result<BottleDraft> ToDraft()
    {
        Domain.PhotoKey? photo = null;
        return
            Photo is not null && Domain.PhotoKey.Parse(Photo).IsFailure(out var invalid, out photo)
            ? invalid
            : new BottleDraft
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
                Photo = photo,
                Texts = [.. Texts.Select(texts => texts.ToDomain())],
            };
    }
}
