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
    bool OffMenu,
    bool Finished,
    bool OnMenu,
    PhotoKey? MainPhoto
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
            bottle.IsOffMenu,
            bottle.IsFinished,
            bottle.IsOnMenu,
            bottle.MainPhoto
        );
}
