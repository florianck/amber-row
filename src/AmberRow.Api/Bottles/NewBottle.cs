namespace AmberRow.Api.Bottles;

using System.ComponentModel.DataAnnotations;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using DomainBottle = AmberRow.Domain.Bottles.Bottle;

internal sealed record NewBottle
{
    [MaxLength(DomainBottle.NameMaximumLength)]
    public required string Name { get; init; }

    [MaxLength(DomainBottle.ProducerMaximumLength)]
    public string? Producer { get; init; }

    public SpiritCategory? SpiritCategory { get; init; }

    [MaxLength(DomainBottle.StyleMaximumLength)]
    public string? Style { get; init; }

    public string? Country { get; init; }

    [MaxLength(DomainBottle.RegionMaximumLength)]
    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public int? VolumeInMillilitres { get; init; }

    [MaxLength(DomainBottle.PrivateNoteMaximumLength)]
    public string? PrivateNote { get; init; }

    public string? Photo { get; init; }

    public int? Stock { get; init; }

    public BottleTexts[] Texts { get; init; } = [];

    public Result<BottleDraft> ToDraft()
    {
        PhotoKey? photo = null;
        return Photo is not null && PhotoKey.Parse(Photo).IsFailure(out var invalid, out photo)
            ? invalid
            : new BottleDraft
            {
                Name = Name,
                Producer = Producer,
                SpiritCategory = SpiritCategory,
                Style = Style,
                Country = Country,
                Region = Region,
                AgeInYears = AgeInYears,
                AlcoholByVolume = AlcoholByVolume,
                VolumeInMillilitres = VolumeInMillilitres,
                PrivateNote = PrivateNote,
                Photo = photo,
                Stock = Stock,
                Texts = [.. Texts.Select(texts => texts.ToDomain())],
            };
    }
}
