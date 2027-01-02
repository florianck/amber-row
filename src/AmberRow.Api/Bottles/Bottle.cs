namespace AmberRow.Api.Bottles;

using AmberRow.Api.Photos;
using AmberRow.Application.Bottles;
using AmberRow.Domain;

internal sealed record Bottle
{
    public required Guid Id { get; init; }

    public required Guid CabinetId { get; init; }

    public required string Name { get; init; }

    public required string? Producer { get; init; }

    public required SpiritCategory SpiritCategory { get; init; }

    public required string? Style { get; init; }

    public required string? Country { get; init; }

    public required string? Region { get; init; }

    public required int? AgeInYears { get; init; }

    public required decimal? AlcoholByVolume { get; init; }

    public required int? VolumeInMillilitres { get; init; }

    public required string? PrivateNote { get; init; }

    public required int Stock { get; init; }

    public required bool OffMenu { get; init; }

    public required bool Finished { get; init; }

    public required BottlePhoto[] Photos { get; init; }

    public required bool OnMenu { get; init; }

    public required string SourceLanguage { get; init; }

    public required BottleTexts[] Texts { get; init; }

    public required BottleProof[] Proofs { get; init; }

    public static Bottle From(BottleDetails details, PhotoAddresses photos) =>
        new()
        {
            Id = details.Id.Value,
            CabinetId = details.Cabinet.Value,
            Name = details.Name,
            Producer = details.Producer,
            SpiritCategory = details.SpiritCategory,
            Style = details.Style,
            Country = details.Country,
            Region = details.Region,
            AgeInYears = details.AgeInYears,
            AlcoholByVolume = details.AlcoholByVolume,
            VolumeInMillilitres = details.VolumeInMillilitres,
            PrivateNote = details.PrivateNote,
            Stock = details.Stock,
            OffMenu = details.OffMenu,
            Finished = details.Finished,
            Photos =
            [
                .. details.Photos.Select(photo => new BottlePhoto(
                    photo.Value,
                    photos.Address(photo),
                    photo == details.MainPhoto
                )),
            ],
            OnMenu = details.OnMenu,
            SourceLanguage = details.SourceLanguage,
            Texts = [.. details.Texts.Select(BottleTexts.From)],
            Proofs = [.. details.Proofs.Select(BottleProof.From)],
        };
}
