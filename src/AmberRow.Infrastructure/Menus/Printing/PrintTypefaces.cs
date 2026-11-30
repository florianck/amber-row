namespace AmberRow.Infrastructure.Menus.Printing;

using QuestPDF.Drawing;

internal static class PrintTypefaces
{
    public const string Display = "Playfair Display";
    public const string Classic = "Cormorant Garamond";

    // This static cut names its family with its weight.
    public const string SmallCaps = "Cormorant SC SemiBold";
    public const string Sans = "Inter";

    private const string Fallback = "Noto Sans";
    private const string EmojiFallback = "Noto Emoji";
    private const string JapaneseFallback = "Noto Sans JP";

    private static readonly Lazy<bool> Registered = new(RegisterEmbeddedFonts);

    public static string[] WithFallbacks(string typeface)
    {
        _ = Registered.Value;
        return [typeface, Fallback, EmojiFallback, JapaneseFallback];
    }

    private static bool RegisterEmbeddedFonts()
    {
        var assembly = typeof(PrintTypefaces).Assembly;
        foreach (
            var font in assembly
                .GetManifestResourceNames()
                .Where(name => name.EndsWith(".ttf", StringComparison.Ordinal))
        )
        {
            FontManager.RegisterFontFromEmbeddedResource(assembly, font);
        }

        return true;
    }
}
