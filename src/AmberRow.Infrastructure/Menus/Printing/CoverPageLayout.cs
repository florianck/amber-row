namespace AmberRow.Infrastructure.Menus.Printing;

using AmberRow.Application.Menus;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

internal static class CoverPageLayout
{
    // At least 30 mm printed, so phones scan it from across a table.
    private const float QrCodeMillimetres = 34;

    public static void Compose(PageDescriptor page, CoverPage cover)
    {
        page.Content()
            .Layers(layers =>
            {
                layers.Layer().Svg(size => PrintTokens.Glow(size.Width, size.Height));
                layers
                    .PrimaryLayer()
                    .Extend()
                    .AlignBottom()
                    .PaddingHorizontal(50)
                    .LineHorizontal(2)
                    .LineColor(PrintTokens.Gold);
            });
        page.Footer()
            .PaddingTop(20)
            .PaddingHorizontal(34)
            .PaddingBottom(34)
            .Row(row =>
            {
                row.RelativeItem()
                    .AlignBottom()
                    .PaddingRight(12)
                    .Column(name =>
                    {
                        name.Item()
                            .Text(PrintTexts.Kicker.ToUpperInvariant())
                            .Style(PrintStyles.Kicker);
                        name.Item()
                            .PaddingTop(4)
                            .Text(cover.CabinetName)
                            .Style(PrintStyles.CabinetName);
                    });
                row.ConstantItem(QrCodeMillimetres, Unit.Millimetre)
                    .AlignBottom()
                    .Column(qrCode =>
                    {
                        qrCode
                            .Item()
                            .Hyperlink(cover.Link.Address.ToString())
                            .Width(QrCodeMillimetres, Unit.Millimetre)
                            .Height(QrCodeMillimetres, Unit.Millimetre)
                            .Svg(QrCodeSvg(cover.Link.QrCode));
                        qrCode
                            .Item()
                            .PaddingTop(4)
                            .AlignCenter()
                            .Text(PrintTexts.QrCodeCaption)
                            .Style(PrintStyles.Caption);
                    });
            });
    }

    private static string QrCodeSvg(MenuQrCode qrCode) => $"""
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {qrCode.Size} {qrCode.Size}" shape-rendering="crispEdges">
          <rect width="{qrCode.Size}" height="{qrCode.Size}" fill="{PrintTokens.Paper}"/>
          <path d="{qrCode.Path}" fill="{PrintTokens.Ink}"/>
        </svg>
        """;
}
