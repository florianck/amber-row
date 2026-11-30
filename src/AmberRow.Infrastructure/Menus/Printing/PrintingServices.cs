namespace AmberRow.Infrastructure.Menus.Printing;

using AmberRow.Application.Menus;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using QuestPDF.Infrastructure;

internal static class PrintingServices
{
    public static IServiceCollection AddPrintedMenus(
        this IServiceCollection services,
        IConfiguration configuration
    )
    {
        // Amber Row is one individual's hobby project, which QuestPDF's Community licence covers.
        QuestPDF.Settings.License = LicenseType.Community;
        QuestPDF.Settings.UseSystemFonts = false;
        QuestPDF.Settings.FontDiscoveryPath = null;
        // The fallback fonts cover the glyphs the design typefaces lack; a glyph none of them has prints as a gap instead of failing the whole Printed Menu.
        QuestPDF.Settings.ThrowOnMissingTextGlyphs = false;

        var options = configuration.GetSection(PrintedMenuOptions.Section).Get<PrintedMenuOptions>()
            ?? new();
        return services
            .AddSingleton<Func<PrintedMenu, IDocument>>(printedMenu =>
                PrintedMenuLayout.Compose(printedMenu, options)
            )
            .AddSingleton<IPrintedMenuRenderer, PrintedMenuRenderer>();
    }
}
