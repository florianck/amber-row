namespace AmberRow.Infrastructure.Menus.Printing;

using System.Collections.Frozen;
using System.Globalization;
using AmberRow.Application.Menus;
using AmberRow.Domain;

internal static class PrintTexts
{
    public const string Kicker = "Die Karte";
    public const string QrCodeCaption = "Digitale Karte";
    public const string Nose = "Nase";
    public const string Palate = "Gaumen";
    public const string Finish = "Abgang";

    private static readonly CultureInfo German = CultureInfo.GetCultureInfo("de-DE");

    private static readonly Lazy<FrozenDictionary<string, string>> CountryNames = new(
        ReadCountryNames
    );

    public static string NameOf(SpiritCategory category) =>
        category switch
        {
            SpiritCategory.Whisky => "Whisky",
            SpiritCategory.BrandyAndCognac => "Brandy & Cognac",
            SpiritCategory.Rum => "Rum",
            SpiritCategory.Gin => "Gin",
            SpiritCategory.Vodka => "Wodka",
            SpiritCategory.TequilaAndMezcal => "Tequila & Mezcal",
            SpiritCategory.Liqueur => "Likör",
            SpiritCategory.Other => "Sonstiges",
            _ => throw new ArgumentOutOfRangeException(nameof(category), category, message: null),
        };

    public static string KindOf(MenuBottle bottle) =>
        string.Join(" · ", new[] { NameOf(bottle.SpiritCategory), bottle.Style }.OfType<string>());

    public static string FactsOf(MenuBottle bottle) =>
        string.Join(
            " · ",
            new[]
            {
                bottle.AgeInYears is { } age ? $"{age} Jahre" : null,
                bottle.AlcoholByVolume is { } alcohol
                    ? string.Create(German, $"{alcohol:0.#} % vol.")
                    : null,
                bottle.VolumeInMillilitres is { } volume
                    ? string.Create(German, $"{volume:#,0} ml")
                    : null,
                bottle.Country is { } country
                    ? CountryNames.Value.GetValueOrDefault(country, country)
                    : null,
                bottle.Region,
            }.OfType<string>()
        );

    private static FrozenDictionary<string, string> ReadCountryNames()
    {
        using var stream = typeof(PrintTexts).Assembly.GetManifestResourceStream(
            $"{typeof(PrintTexts).Namespace}.GermanCountryNames.tsv"
        ) ?? throw new InvalidOperationException("The German country names are not embedded.");
        using var reader = new StreamReader(stream);
        return reader
            .ReadToEnd()
            .Split('\n', StringSplitOptions.RemoveEmptyEntries)
            .Select(line => line.Split('\t'))
            .ToFrozenDictionary(entry => entry[0], entry => entry[1], StringComparer.Ordinal);
    }
}
