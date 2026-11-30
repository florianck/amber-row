namespace AmberRow.Infrastructure.Menus.Printing;

using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

internal static class PrintStyles
{
    public static TextStyle Kicker =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.SmallCaps))
            .SemiBold()
            .FontSize(10)
            .LetterSpacing(0.3f)
            .FontColor(PrintTokens.Brass);

    public static TextStyle CabinetName =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Classic))
            .Medium()
            .Italic()
            .FontSize(46)
            .LineHeight(1)
            .FontColor(PrintTokens.Ink);

    public static TextStyle Caption =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Sans))
            .FontSize(8.5f)
            .FontColor(PrintTokens.Caption);

    public static TextStyle BottleName =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Display))
            .Bold()
            .FontSize(24)
            .LineHeight(1.1f)
            .FontColor(PrintTokens.Ink);

    public static TextStyle Producer =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Classic))
            .Medium()
            .Italic()
            .FontSize(14)
            .FontColor(PrintTokens.InkSoft);

    public static TextStyle Facts =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.SmallCaps))
            .SemiBold()
            .FontSize(10.5f)
            .LetterSpacing(0.14f)
            .FontColor(PrintTokens.InkSoft);

    public static TextStyle Description =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Display))
            .Italic()
            .FontSize(12)
            .LineHeight(1.45f)
            .FontColor(PrintTokens.Ink);

    public static TextStyle TastingLabel =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.SmallCaps))
            .SemiBold()
            .FontSize(9)
            .LetterSpacing(0.2f)
            .FontColor(PrintTokens.Brass);

    public static TextStyle TastingNote =>
        TextStyle
            .Default.FontFamily(PrintTypefaces.WithFallbacks(PrintTypefaces.Classic))
            .Medium()
            .Italic()
            .FontSize(13)
            .LineHeight(1.3f)
            .FontColor(PrintTokens.Ink);
}
