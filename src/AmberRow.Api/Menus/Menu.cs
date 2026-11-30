namespace AmberRow.Api.Menus;

using AmberRow.Api.Photos;

internal sealed record Menu(string CabinetName, MenuSection[] Sections)
{
    public static Menu From(Application.Menus.Menu menu, PhotoAddresses photos) =>
        new(
            menu.CabinetName,
            [
                .. menu.Sections.Select(section => new MenuSection(
                    SpiritCategories.From(section.SpiritCategory),
                    [.. section.Bottles.Select(bottle => MenuBottle.From(bottle, photos))]
                )),
            ]
        );
}
