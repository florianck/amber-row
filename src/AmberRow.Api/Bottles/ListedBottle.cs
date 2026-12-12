namespace AmberRow.Api.Bottles;

using AmberRow.Api.Photos;
using AmberRow.Application.Bottles;
using AmberRow.Domain;

internal sealed record ListedBottle(
    Guid Id,
    string Name,
    SpiritCategory SpiritCategory,
    string? Style,
    int? AgeInYears,
    decimal? AlcoholByVolume,
    bool OffMenu,
    bool Finished,
    bool OnMenu,
    string? PhotoUrl
)
{
    public static ListedBottle From(BottleSummary summary, PhotoAddresses photos) =>
        new(
            summary.Id.Value,
            summary.Name,
            summary.SpiritCategory,
            summary.Style,
            summary.AgeInYears,
            summary.AlcoholByVolume,
            summary.OffMenu,
            summary.Finished,
            summary.OnMenu,
            photos.Of(summary.MainPhoto)
        );
}
