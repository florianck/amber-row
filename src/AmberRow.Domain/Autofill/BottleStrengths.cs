namespace AmberRow.Domain.Autofill;

using System.Text.RegularExpressions;

internal static partial class BottleStrengths
{
    private const int OwnDataReach = 1000;
    private const int ClauseReach = 60;
    private const int FollowingReach = 40;

    public static bool StatesOnlyOtherStrengths(SourcePage page, string name, decimal strength)
    {
        var own = Own(page, name).ToList();
        return own.Count > 0 && !own.Contains(strength);
    }

    public static bool Names(SourcePage page, string name)
    {
        var words = WordsOf(name);
        var title = SourcePage.Fold(page.Title);
        return Lines()
            .Matches(page.Body)
            .Select(line => $"{title} {SourcePage.Fold(line.Value)}")
            .Append(title)
            .Any(text => words.All(word => text.Contains(word, StringComparison.Ordinal)));
    }

    public static IEnumerable<decimal> Own(SourcePage page, string name)
    {
        var words = WordsOf(name);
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
            .SelectMany(text =>
                Percentages().Matches(text).Where(match => IsOfTheBottle(text, match))
            )
            .Where(IsStrength);
        var following =
            named.Count == 0
                ? Strengths()
                    .Matches(page.Body)
                    .Where(match => IsOfTheBottle(page.Body, match))
                    .Take(1)
                : named.SelectMany(line =>
                {
                    var reach = page.Body[
                        line.Index..Math.Min(page.Body.Length, line.Index + OwnDataReach)
                    ];
                    return Strengths()
                        .Matches(reach)
                        .Where(match => IsOfTheBottle(reach, match))
                        .Take(1);
                });
        return onNamedLines
            .Concat(following)
            .Select(match => StatedNumbers.Parse(match.Groups["n"].Value))
            .OfType<decimal>();
    }

    private static bool IsStrength(Match percentage) =>
        StatedNumbers.Parse(percentage.Groups["n"].Value) is >= 15 and <= 96;

    // Distilling, cask entry and wine strengths, discounts and shares are percentages too.
    private static bool IsOfTheBottle(string text, Match match)
    {
        var number = match.Groups["n"];
        var before = text[Math.Max(0, number.Index - ClauseReach)..number.Index];
        var clause = ClauseEnds().Split(before)[^1];
        var end = number.Index + number.Length;
        var after = text[end..Math.Min(text.Length, end + FollowingReach)];
        return !LeadsToAnotherPercentage().IsMatch(clause)
            && !MarksAnotherPercentage().IsMatch(after);
    }

    private static string[] WordsOf(string name) =>
        [.. Words().Matches(SourcePage.Fold(name)).Select(match => match.Value)];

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

    [GeneratedRegex(@"[!?;\n%]|(?<!\b(?:ca|alc|vol|approx))\.\s", RegexOptions.IgnoreCase, 1000)]
    private static partial Regex ClauseEnds();

    [GeneratedRegex(
        @"(?:(?:distill\w*|destillier\w*|gebrannt|off the stills?|new[- ]make|rohbrand|feinbrand)(?:\s+(?!bottl|abgef)[\w-]+){0,3}?\s+(?:to|at|auf|mit|with|of|von|has|hat|is|ist)"
            + @"|(?:distill\w*|destillation\w*|brenn|entry|filling|einfüll|fassfüll|still)[- ]?(?:strength|proof|stärke|abv)\s*(?::|of|von|is|ist)?"
            + @"|(?:filled|entered|goes|put|gefüllt)\s+(?:in ?to|in)\s+(?:the\s+)?(?:casks?|barrels?)\s+at"
            + @"|(?:sherry|port(?:wein)?|wines?|wein|madeira)\s+(?:(?:is\s+|was\s+)?(?:fortified\s+)?(?:to|with|at|of)|mit|auf|von|hat|has)"
            + @"|fortified to|spare\w*(?:\s+sie)?|rabatt von|discount of|reduziert um)"
            + @"\s*(?:(?:about|around|circa|ca\.?|approx\.?|rund|etwa)\s+)?$|(?:^|\s)[-−]$",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex LeadsToAnotherPercentage();

    [GeneratedRegex(
        @"^\s*%\s*(?:günstiger|reduziert|gespart|sparen|cheaper)"
            + @"|^\s*%\s*(?:(?:of|aus|an)\s+)?(?:(?:malted\s+)?(?:corn|maize|rye|barley|wheat|malt(?:ed)?|mais|roggen|gerste\w*|weizen|malz|agave)\b(?!\s+(?:whisk|gin|rum|vodka))"
            + @"|ex[- ](?:bourbon|sherry)|(?:bourbon|sherry|oloroso|px)\s+(?:casks|barrels|fässer))"
            + @"|^\s*(?:%\s*)?(?:(?:vol|abv|alc)\b\.?\s*)?(?:ins\s+fass|in\s+(?:die|das)\s+(?:fass|fässer)|into\s+(?:the\s+)?(?:casks?|barrels?)|off the stills?|distillation|distilling|cask[- ]entry)",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex MarksAnotherPercentage();
}
