namespace AmberRow.Api.Menus;

internal sealed record MenuLink(Uri Address, MenuQrCode QrCode)
{
    public static MenuLink From(Application.Menus.MenuLink link) =>
        new(link.Address, new MenuQrCode(link.QrCode.Size, link.QrCode.Path));
}
