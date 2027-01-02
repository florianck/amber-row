namespace AmberRow.Domain.Autofill;

using System.Globalization;
using System.Text.RegularExpressions;

internal static partial class StatedNumbers
{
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

    public static decimal? Parse(string number) =>
        decimal.TryParse(
            number.Replace(',', '.'),
            NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture,
            out var parsed
        )
            ? parsed
            : null;

    [GeneratedRegex(@"(?<![\d.,])\d+(?:[.,]\d+)?(?![\d])", RegexOptions.None, 1000)]
    private static partial Regex Numbers();

    [GeneratedRegex(
        @"(?:\d+\s*-?\s*|aged\s+(?:for\s+)?\d+|(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|twenty|thirty|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|[a-zü]+zehn|zwanzig|dreißig)[\s-]*)(?:years?\b|yrs?\b|yo\b|y\.o\.|jahre[ns]?\b|jahr\b|jähr|ans\b|anni\b|años\b)|aged\s+(?:for\s+)?\d",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex Ages();
}
