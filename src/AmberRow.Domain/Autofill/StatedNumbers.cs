namespace AmberRow.Domain.Autofill;

using System.Globalization;
using System.Text.RegularExpressions;

internal static partial class StatedNumbers
{
    private const int OwnDataReach = 1000;

    public static IEnumerable<decimal> NumbersIn(string text) =>
        Numbers().Matches(text).Select(match => Parse(match.Value)).OfType<decimal>();

    public static decimal? FirstNumberIn(string text) =>
        Numbers().Match(text) is { Success: true } match ? Parse(match.Value) : null;

    public static bool Shows(string quote, decimal number) =>
        NumbersIn(quote).Contains(number) || ShowsInWords(quote, number);

    private static bool ShowsInWords(string quote, decimal number) =>
        WordsFor(number) is { } words
        && Regex.IsMatch(
            quote,
            $@"(?<!\p{{L}})(?:{words})(?!(?!jähr|jahr|year)\p{{L}})",
            RegexOptions.IgnoreCase,
            TimeSpan.FromSeconds(1)
        );

    private static string? WordsFor(decimal number) =>
        number switch
        {
            3 => "three|drei",
            4 => "four|vier",
            5 => "five|fünf",
            6 => "six|sechs",
            7 => "seven|sieben",
            8 => "eight|acht",
            10 => "ten|zehn",
            12 => "twelve|zwölf",
            14 => "fourteen|vierzehn",
            15 => "fifteen|fünfzehn",
            16 => "sixteen|sechzehn",
            18 => "eighteen|achtzehn",
            21 => "twenty[- ]one|einundzwanzig",
            25 => "twenty[- ]five|fünfundzwanzig",
            30 => "thirty|dreißig",
            _ => null,
        };

    public static bool ContainsAnAge(string quote) => Ages().IsMatch(quote);

    public static bool StatesOnlyOtherStrengths(SourcePage page, string name, decimal strength)
    {
        var own = OwnStrengths(page, name).ToList();
        return own.Count > 0 && !own.Contains(strength);
    }

    private static decimal? Parse(string number) =>
        decimal.TryParse(
            number.Replace(',', '.'),
            NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture,
            out var parsed
        )
            ? parsed
            : null;

    private static IEnumerable<decimal> OwnStrengths(SourcePage page, string name)
    {
        string[] words = [.. Words().Matches(SourcePage.Fold(name)).Select(match => match.Value)];
        var lines = Lines()
            .Matches(page.Body)
            .Select(line => (line.Index, Text: SourcePage.Fold(line.Value), Raw: line.Value))
            .ToList();
        var named = lines
            .Where(line => words.All(word => line.Text.Contains(word, StringComparison.Ordinal)))
            .ToList();
        if (named.Count == 0)
        {
            named =
            [
                .. lines.Where(line =>
                    line.Text.Contains(words.FirstOrDefault(""), StringComparison.Ordinal)
                ),
            ];
        }

        var onNamedLines = named
            .Select(line => line.Raw)
            .Append(page.Title)
            .SelectMany(text => Percentages().Matches(text))
            .Where(IsStrength);
        var following =
            named.Count == 0
                ? Strengths().Matches(page.Body).Take(1)
                : named.SelectMany(line =>
                    Strengths()
                        .Matches(
                            page.Body[
                                line.Index..Math.Min(page.Body.Length, line.Index + OwnDataReach)
                            ]
                        )
                        .Take(1)
                );
        return onNamedLines
            .Concat(following)
            .Select(match => Parse(match.Groups["n"].Value))
            .OfType<decimal>();
    }

    private static bool IsStrength(Match percentage) =>
        Parse(percentage.Groups["n"].Value) is >= 15 and <= 96;

    [GeneratedRegex(@"(?<![\d.,])\d+(?:[.,]\d+)?(?![\d])", RegexOptions.None, 1000)]
    private static partial Regex Numbers();

    [GeneratedRegex(
        @"(?:\d+\s*-?\s*|aged\s+(?:for\s+)?\d+|(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|twenty|thirty|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|[a-zü]+zehn|zwanzig|dreißig)[\s-]*)(?:years?\b|yrs?\b|yo\b|y\.o\.|jahre[ns]?\b|jahr\b|jähr|ans\b|anni\b|años\b)|aged\s+(?:for\s+)?\d",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex Ages();

    [GeneratedRegex(@"[\p{L}\d]{2,}", RegexOptions.None, 1000)]
    private static partial Regex Words();

    [GeneratedRegex("[^\n]+", RegexOptions.None, 1000)]
    private static partial Regex Lines();

    [GeneratedRegex(
        @"(?<!\b(?:save|up to|spare|bis zu)\s+)(?<![\p{L}%\d.,])(?<n>\d{2}(?:[.,]\d{1,2})?)\s*%(?!\s*(?:off|discount|rabatt)\b)",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex Percentages();

    [GeneratedRegex(
        @"(?<![\d.,])(?<n>\d{2}(?:[.,]\d{1,2})?)\s*(?:%\s*(?:vol|abv|alc)|vol\b)|(?:\balc|\babv\b|alkohol|alcohol|strength|stärke)[^\d\n]{0,25}(?<![\d.,])(?<n>\d{2}(?:[.,]\d{1,2})?)\s*(?:%|vol\b)",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex Strengths();
}
