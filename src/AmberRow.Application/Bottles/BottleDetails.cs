namespace AmberRow.Application.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed record BottleDetails
{
    public required BottleId Id { get; init; }

    public required CabinetId Cabinet { get; init; }

    public required string Name { get; init; }

    public string? Producer { get; init; }

    public required SpiritCategory SpiritCategory { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public int? VolumeInMillilitres { get; init; }

    public string? PrivateNote { get; init; }

    public required int Stock { get; init; }

    public required bool OffMenu { get; init; }

    public required bool Finished { get; init; }

    public PhotoKey? MainPhoto { get; init; }

    public required IReadOnlyList<PhotoKey> Photos { get; init; }

    public required bool OnMenu { get; init; }

    public required string SourceLanguage { get; init; }

    public required IReadOnlyList<LanguageTexts> Texts { get; init; }

    public required IReadOnlyList<BottleProof> Proofs { get; init; }

    public static BottleDetails Of(Bottle bottle) =>
        new()
        {
            Id = bottle.Id,
            Cabinet = bottle.Cabinet,
            Name = bottle.Name,
            Producer = bottle.Producer,
            SpiritCategory = bottle.SpiritCategory,
            Style = bottle.Style,
            Country = bottle.Country?.Value,
            Region = bottle.Region,
            AgeInYears = bottle.AgeInYears,
            AlcoholByVolume = bottle.AlcoholByVolume,
            VolumeInMillilitres = bottle.VolumeInMillilitres,
            PrivateNote = bottle.PrivateNote,
            Stock = bottle.Stock,
            OffMenu = bottle.IsOffMenu,
            Finished = bottle.IsFinished,
            MainPhoto = bottle.MainPhoto,
            Photos = bottle.Photos,
            OnMenu = bottle.IsOnMenu,
            SourceLanguage = bottle.SourceLanguage.Value,
            Proofs = bottle.Proofs,
            Texts =
            [
                .. bottle
                    .Texts.OrderBy(texts => texts.Language != bottle.SourceLanguage)
                    .ThenBy(texts => texts.Language.Value, StringComparer.Ordinal)
                    .Select(texts => texts.ToLanguageTexts()),
            ],
        };
}
