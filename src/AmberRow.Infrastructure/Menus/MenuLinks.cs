namespace AmberRow.Infrastructure.Menus;

using AmberRow.Application.Menus;
using AmberRow.Domain.Cabinets;
using Net.Codecrete.QrCodeGenerator;

internal sealed class MenuLinks(string? publicBaseUrl) : IMenuLinks
{
    public const string PublicBaseUrlSetting = "PublicBaseUrl";

    // Printed QR codes point to this address for as long as the Cabinet exists, so it never changes (ADR-0005, ADR-0014).
    private const string MenuPath = "menu";

    // A quiet zone of at least four modules lets every scanner find the code.
    private const int QuietZone = 4;

    public MenuLink To(CabinetId cabinet)
    {
        var address = new Uri($"{PublicBaseUrl.TrimEnd('/')}/{MenuPath}/{cabinet.Value}");
        var qrCode = QrCode.EncodeText(address.ToString(), QrCode.Ecc.Medium);
        return new MenuLink(
            address,
            new MenuQrCode(qrCode.Size + (2 * QuietZone), qrCode.ToGraphicsPath(QuietZone))
        );
    }

    private string PublicBaseUrl =>
        publicBaseUrl
        ?? throw new InvalidOperationException(
            $"The setting '{PublicBaseUrlSetting}' is not configured."
        );
}
