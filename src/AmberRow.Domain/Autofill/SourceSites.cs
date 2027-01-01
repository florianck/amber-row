namespace AmberRow.Domain.Autofill;

using System.Globalization;
using System.Text;

public static class SourceSites
{
    public static IReadOnlyList<string> Blocked =>
        [
            "ebay.de",
            "ebay.com",
            "ebay.co.uk",
            "amazon.de",
            "amazon.com",
            "amazon.co.uk",
            "amazon.es",
            "wine-searcher.com",
            "pinterest.com",
            "facebook.com",
            "instagram.com",
            "tiktok.com",
            "youtube.com",
            "reddit.com",
            "quora.com",
            "finewineandgoodspirits.com",
            "vineshop24.de",
        ];

    public static IReadOnlyList<string> TastingNoteSites => [.. Shops, .. Press, .. BrandOwners];

    private static string[] Shops =>
        [
            "whisky.de",
            "whisky.com",
            "masterofmalt.com",
            "thewhiskyexchange.com",
            "whic.de",
            "finedrams.com",
            "royalmilewhiskies.com",
            "whiskyshop.com",
            "lochfynewhiskies.com",
            "whisky-online.com",
            "htfw.com",
            "thewhiskybarrel.com",
            "abbeywhisky.com",
            "nickollsandperks.com",
            "kensingtonwinemarket.com",
            "whisky.fr",
            "conalco.de",
            "urban-drinks.de",
            "rumundco.de",
            "alleswhisky.de",
            "weinquelle.com",
            "myspirits.eu",
            "tastillery.com",
            "spirits.land",
            "whiskyzone.de",
            "delicando.com",
            "cognac-expert.com",
            "diffordsguide.com",
            "distiller.com",
            "tannico.it",
            "callmewine.com",
            "xtrawine.com",
            "vino.com",
            "bernabei.it",
            "totalwine.com",
            "flaviar.com",
            "banneke.com",
            "vinello.de",
            "vinello.eu",
            "falstaff.com",
        ];

    private static string[] Press =>
        [
            "thespiritsbusiness.com",
            "thedrinksbusiness.com",
            "whiskyadvocate.com",
            "whiskynotes.be",
            "whiskyfun.com",
            "whiskyexperts.net",
            "spirituosen-journal.de",
            "about-drinks.com",
            "meininger.de",
            "thewhiskeywash.com",
            "dramface.com",
            "thedramble.com",
            "malt-review.com",
            "breakingbourbon.com",
            "whiskymag.com",
            "scotchwhisky.com",
            "insidethecask.com",
            "thewhiskywire.com",
            "barleymania.com",
            "whiskylady.co",
            "scottishgrocer.co.uk",
            "therumhowlerblog.com",
            "rumporter.com",
            "theginisin.com",
            "ginfoundry.com",
            "iwsc.net",
            "spiritsselection.com",
            "thefatrumpirate.com",
            "rumwonk.com",
            "thewhiskeyjug.com",
        ];

    private static string[] BrandOwners =>
        [
            "malts.com",
            "osborne.es",
            "carlosbrandy.com",
            "remy-cointreau.com",
            "pernod-ricard.com",
            "suntory.com",
            "williamgrant.com",
            "sovereignbrands.com",
        ];

    private static string[] GenericWords =>
        (
            "THE AND DISTILLERY DISTILLERS DISTILLING DESTILLERIE DISTILLERIE BRENNEREI WHISKY WHISKEY "
            + "SINGLE MALT CASK ORIGINAL EDITION COMPANY GRAPPA RESERVA RESERVE GOLD BLACK RUM GIN VODKA "
            + "COGNAC BRANDY TEQUILA MEZCAL LIQUEUR SPIRITS"
        ).Split(' ');

    internal static bool IsBlocked(string host) => IsOn(host, Blocked);

    internal static bool IsWikipedia(string host) => IsOn(host, ["wikipedia.org"]);

    internal static bool PublishesTastingNotes(string host) => IsOn(host, TastingNoteSites);

    internal static bool LooksLikeTheHostOf(string host, IEnumerable<string> producersAndBrands)
    {
        var labels = host.ToUpperInvariant().Split('.');
        var secondLevel = labels.Length > 2 && labels[^2] is "CO" or "COM" ? 3 : 2;
        var registrable = labels[Math.Max(0, labels.Length - secondLevel)];
        var label = registrable.Replace("-", "", StringComparison.Ordinal);
        var words = producersAndBrands
            .SelectMany(Spellings)
            .SelectMany(Words)
            .ToHashSet(StringComparer.Ordinal);
        return IsMadeOf(label, words, named: false);
    }

    private static bool IsOn(string host, IEnumerable<string> sites) =>
        sites.Any(site => host == site || host.EndsWith("." + site, StringComparison.Ordinal));

    private static bool IsMadeOf(string label, HashSet<string> words, bool named) =>
        label.Length == 0
            ? named
            : words
                .Union(GenericWords, StringComparer.Ordinal)
                .Any(word =>
                    label.StartsWith(word, StringComparison.Ordinal)
                    && IsMadeOf(
                        label[word.Length..],
                        words,
                        named
                            || (
                                word.Length >= 4
                                && !GenericWords.Contains(word, StringComparer.Ordinal)
                            )
                    )
                );

    private static IEnumerable<string> Spellings(string text)
    {
        var upper = text.ToUpperInvariant().Replace("ß", "SS", StringComparison.Ordinal);
        yield return upper;
        yield return upper
            .Replace("Ä", "AE", StringComparison.Ordinal)
            .Replace("Ö", "OE", StringComparison.Ordinal)
            .Replace("Ü", "UE", StringComparison.Ordinal);
    }

    private static IEnumerable<string> Words(string text)
    {
        var plain = new StringBuilder();
        foreach (
            var letter in text.Replace("'", "", StringComparison.Ordinal)
                .Replace("’", "", StringComparison.Ordinal)
                .Normalize(NormalizationForm.FormD)
        )
        {
            if (CharUnicodeInfo.GetUnicodeCategory(letter) != UnicodeCategory.NonSpacingMark)
            {
                plain.Append(char.IsAsciiLetterOrDigit(letter) ? letter : ' ');
            }
        }

        return plain
            .ToString()
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(word => word.Length >= 2);
    }
}
