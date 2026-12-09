namespace AmberRow.Application.Menus;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Menus;

public sealed class Menus(
    IMenuReader reader,
    IMenuLinks links,
    IPrintedMenuRenderer renderer,
    IPhotoStore photos,
    ICurrentOwner currentOwner
)
{
    public async Task<Result<Menu>> Of(CabinetId cabinet, CancellationToken cancellationToken) =>
        await reader.Of(cabinet, cancellationToken) is { } menu ? menu : MenusErrors.NotFound;

    public async Task<Result<MenuLink>> LinkTo(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) => await IsMember(cabinet, cancellationToken) ? links.To(cabinet) : MenusErrors.NotFound;

    public async Task<Result<PrintedMenuFile>> PrintWholeMenu(
        CabinetId cabinet,
        CancellationToken cancellationToken
    )
    {
        if (await MenuOfAMember(cabinet, cancellationToken) is not { } menu)
        {
            return MenusErrors.NotFound;
        }

        List<MenuPage> pages = [];
        foreach (var bottle in menu.Sections.SelectMany(section => section.Bottles))
        {
            pages.Add(await PageOf(bottle, cancellationToken));
        }

        return Printed(menu.CabinetName, PrintedMenu.Whole(CoverOf(cabinet, menu), pages));
    }

    public async Task<Result<PrintedMenuFile>> PrintCoverPage(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        await MenuOfAMember(cabinet, cancellationToken) is { } menu
            ? Printed(menu.CabinetName, PrintedMenu.CoverPageOnly(CoverOf(cabinet, menu)))
            : MenusErrors.NotFound;

    public async Task<Result<PrintedMenuFile>> PrintMenuPage(
        BottleId bottle,
        CancellationToken cancellationToken
    )
    {
        var shown = await reader.CabinetOf(bottle, cancellationToken) is { } cabinet
            ? (await MenuOfAMember(cabinet, cancellationToken))
                ?.Sections.SelectMany(section => section.Bottles)
                .SingleOrDefault(onMenu => onMenu.Id == bottle)
            : null;
        return shown is null
            ? MenusErrors.MenuPageNotFound
            : Printed(shown.Name, PrintedMenu.MenuPageOnly(await PageOf(shown, cancellationToken)));
    }

    private async Task<bool> IsMember(CabinetId cabinet, CancellationToken cancellationToken)
    {
        var owner = currentOwner.Id
            ?? throw new InvalidOperationException(
                "Only a signed-in Owner shares or prints a Menu."
            );
        return await reader.HasMember(cabinet, owner, cancellationToken);
    }

    private async Task<Menu?> MenuOfAMember(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        await IsMember(cabinet, cancellationToken)
            ? await reader.Of(cabinet, cancellationToken)
            : null;

    private CoverPage CoverOf(CabinetId cabinet, Menu menu) =>
        new(menu.CabinetName, links.To(cabinet));

    private async Task<MenuPage> PageOf(MenuBottle bottle, CancellationToken cancellationToken) =>
        new(
            bottle,
            bottle.MainPhoto is { } photo ? await photos.Read(photo, cancellationToken) : null
        );

    private PrintedMenuFile Printed(string title, PrintedMenu printedMenu) =>
        new(title, renderer.Render(printedMenu));
}
