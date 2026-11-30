namespace AmberRow.Infrastructure.Menus.Printing;

using AmberRow.Application.Menus;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

internal static class PrintedMenuLayout
{
    // Fixed, so the same Menu always prints byte for byte the same PDF.
    private static readonly DateTimeOffset Printed = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

    public static IDocument Compose(PrintedMenu printedMenu, PrintedMenuOptions options) =>
        Document
            .Create(document =>
            {
                if (printedMenu.Cover is { } cover)
                {
                    document.Page(page => CoverPageLayout.Compose(Framed(page), cover));
                }

                foreach (var menuPage in printedMenu.Pages)
                {
                    document.Page(page => MenuPageLayout.Compose(Framed(page), menuPage));
                }
            })
            .WithMetadata(
                new DocumentMetadata
                {
                    Title = TitleOf(printedMenu),
                    Creator = "Amber Row",
                    Language = "de-DE",
                    CreationDate = Printed,
                    ModifiedDate = Printed,
                }
            )
            .WithSettings(new DocumentSettings { ImageRasterDpi = options.PhotoDpi });

    private static string TitleOf(PrintedMenu printedMenu) =>
        printedMenu.Cover?.CabinetName ?? printedMenu.Pages[0].Bottle.Name;

    private static PageDescriptor Framed(PageDescriptor page)
    {
        page.Size(PageSizes.A5);
        page.Margin(0);
        page.PageColor(PrintTokens.Paper);
        page.DefaultTextStyle(style =>
            style
                .FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Sans))
                .FontColor(PrintTokens.Ink)
        );
        page.Foreground()
            .Padding(14)
            .Border(0.75f)
            .BorderColor(PrintTokens.Gold)
            .Padding(3)
            .Border(0.5f)
            .BorderColor(PrintTokens.GoldSoft);
        return page;
    }
}
