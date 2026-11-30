namespace AmberRow.Api.Bottles;

using AmberRow.Api.Photos;
using AmberRow.Application.Bottles;

internal sealed record ListedBottle(
    Guid Id,
    string Name,
    SpiritCategory SpiritCategory,
    string? Style,
    int? AgeInYears,
    decimal? AlcoholByVolume,
    bool OnMenu,
    string? PhotoUrl
)
{
    public static ListedBottle From(BottleSummary summary, PhotoAddresses photos) =>
        new(
            summary.Id.Value,
            summary.Name,
            SpiritCategories.From(summary.SpiritCategory),
            summary.Style,
            summary.AgeInYears,
            summary.AlcoholByVolume,
            summary.OnMenu,
            photos.Of(summary.Photo)
        );
}
