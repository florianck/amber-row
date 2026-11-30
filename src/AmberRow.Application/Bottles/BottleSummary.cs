namespace AmberRow.Application.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;

public sealed record BottleSummary(
    BottleId Id,
    string Name,
    SpiritCategory SpiritCategory,
    string? Style,
    int? AgeInYears,
    decimal? AlcoholByVolume,
    bool OnMenu,
    PhotoKey? Photo
)
{
    public static BottleSummary Of(Bottle bottle) =>
        new(
            bottle.Id,
            bottle.Name,
            bottle.SpiritCategory,
            bottle.Style,
            bottle.AgeInYears,
            bottle.AlcoholByVolume,
            bottle.IsOnMenu,
            bottle.Photo
        );
}
