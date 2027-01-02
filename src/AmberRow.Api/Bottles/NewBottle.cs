namespace AmberRow.Api.Bottles;

using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using DomainBottle = AmberRow.Domain.Bottles.Bottle;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewBottle
{
    private const int ReceiptsMaximum = 10;
    private const int ReceiptMaximumLength = 64 * 1024;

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

    public string[] Photos { get; init; } = [];

    public string? MainPhoto { get; init; }

    public int? Stock { get; init; }

    public BottleTexts[] Texts { get; init; } = [];

    [MaxLength(ReceiptsMaximum)]
    public string[]? Receipts { get; init; }

    public Result<BottleDraft> ToDraft()
    {
        if (
            Receipts is { } sent
            && (
                sent.Length > ReceiptsMaximum
                || sent.Any(receipt => receipt is { Length: > ReceiptMaximumLength })
            )
        )
        {
            return BottlesErrors.ReceiptsTooLarge;
        }

        var photos = new List<PhotoKey>();
        foreach (var typed in Photos)
        {
            if (PhotoKey.Parse(typed).IsFailure(out var invalid, out var photo))
            {
                return invalid;
            }

            photos.Add(photo);
        }

        PhotoKey? mainPhoto = null;
        return
            MainPhoto is not null
            && PhotoKey.Parse(MainPhoto).IsFailure(out var invalidMain, out mainPhoto)
            ? invalidMain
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
                Photos = photos,
                MainPhoto = mainPhoto,
                Stock = Stock,
                Texts = [.. Texts.Select(texts => texts.ToDomain())],
            };
    }
}
