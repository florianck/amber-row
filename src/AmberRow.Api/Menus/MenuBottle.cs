namespace AmberRow.Api.Menus;

using AmberRow.Api.Photos;
using AmberRow.Domain;

internal sealed record MenuBottle(
    Guid Id,
    string Name,
    string? Producer,
    SpiritCategory SpiritCategory,
    string? Style,
    string? Country,
    string? Region,
    int? AgeInYears,
    decimal? AlcoholByVolume,
    int? VolumeInMillilitres,
    string? PhotoUrl,
    string? Description,
    string? Nose,
    string? Palate,
    string? Finish
)
{
    public static MenuBottle From(Application.Menus.MenuBottle bottle, PhotoAddresses photos) =>
        new(
            bottle.Id.Value,
            bottle.Name,
            bottle.Producer,
            bottle.SpiritCategory,
            bottle.Style,
            bottle.Country,
            bottle.Region,
            bottle.AgeInYears,
            bottle.AlcoholByVolume,
            bottle.VolumeInMillilitres,
            photos.Of(bottle.MainPhoto),
            bottle.Description,
            bottle.Nose,
            bottle.Palate,
            bottle.Finish
        );
}
