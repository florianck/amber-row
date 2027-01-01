namespace AmberRow.Domain.Autofill;

using System.Text;
using System.Text.RegularExpressions;

internal sealed partial class SourcePage
{
    private const int Around = 300;
    private const int HeadingLength = 120;
    private const int ReaderHeaderReach = 1500;
    private const int ReaderFooterReach = 300;

    private readonly string folded;

    public SourcePage(OpenedPage page)
    {
        Title = page.Title;
        Body = FrontMatter().Replace(page.Text, "");
        folded = Fold(Body);
    }

    public string Title { get; }

    public string Body { get; }

    public static string Fold(string text) =>
        SpaceBeforePunctuation()
            .Replace(
                Spaces()
                    .Replace(
                        Markup()
                            .Replace(
                                Dashes()
                                    .Replace(
                                        Marks()
                                            .Replace(
                                                LinkTargets()
                                                    .Replace(
                                                        Unnormalizable()
                                                            .Replace(text, " ")
                                                            .Normalize(NormalizationForm.FormKC),
                                                        " "
                                                    ),
                                                ""
                                            ),
                                        "-"
                                    ),
                                " "
                            ),
                        " "
                    ),
                ""
            )
            .ToUpperInvariant()
            .Trim();

    public QuotePlace? Find(string quote)
    {
        var wanted = Fold(quote);
        if (wanted.Length == 0)
        {
            return null;
        }

        var skipped = 0;
        for (
            var at = folded.IndexOf(wanted, StringComparison.Ordinal);
            at >= 0;
            at = folded.IndexOf(wanted, at + 1, StringComparison.Ordinal)
        )
        {
            if (IsWholeWords(at, wanted.Length))
            {
                return Place(wanted, skipped);
            }

            skipped++;
        }

        return null;
    }

    public string HeadingAbove(QuotePlace place)
    {
        var heading = Headings().Matches(Body[..place.Start]).LastOrDefault()?.Value ?? "";
        var readable = Readable(heading);
        return readable[..Math.Min(readable.Length, HeadingLength)];
    }

    public string Before(QuotePlace place) =>
        Readable(Body[Math.Max(0, place.Start - Around)..place.Start]);

    public string After(QuotePlace place) =>
        Readable(Body[place.End..Math.Min(Body.Length, place.End + Around)]);

    public bool IsByReader(QuotePlace place)
    {
        var before = Body[Math.Max(0, place.Start - ReaderHeaderReach)..place.Start];
        var header = ReaderHeader().Matches(before).LastOrDefault();
        var heading = Headings().Matches(before).LastOrDefault();
        var footer = Body[place.End..Math.Min(Body.Length, place.End + ReaderFooterReach)];
        return (header is not null && header.Index >= (heading?.Index ?? 0))
            || ReaderFooter().IsMatch(footer);
    }

    private static string Readable(string text) =>
        Spaces().Replace(LinkTargets().Replace(text, "]"), " ").Trim();

    private static int Count(string text, string wanted)
    {
        var count = 0;
        for (
            var at = text.IndexOf(wanted, StringComparison.Ordinal);
            at >= 0;
            at = text.IndexOf(wanted, at + 1, StringComparison.Ordinal)
        )
        {
            count++;
        }

        return count;
    }

    private static int FirstTrue(int from, int to, Func<int, bool> holds)
    {
        var (low, high) = (from, to);
        while (low < high)
        {
            var middle = (low + high) / 2;
            if (holds(middle))
            {
                high = middle;
            }
            else
            {
                low = middle + 1;
            }
        }

        return low;
    }

    private QuotePlace Place(string wanted, int skipped)
    {
        var end = FirstTrue(0, Body.Length, at => Count(Fold(Body[..at]), wanted) > skipped);
        var start =
            FirstTrue(0, end, at => !Fold(Body[at..end]).Contains(wanted, StringComparison.Ordinal))
            - 1;
        return new QuotePlace(Math.Max(0, start), end);
    }

    private bool IsWholeWords(int at, int length)
    {
        var end = at + length;
        var cutAtStart =
            at > 0 && char.IsLetterOrDigit(folded[at]) && char.IsLetterOrDigit(folded[at - 1]);
        var cutAtEnd =
            end < folded.Length
            && char.IsLetterOrDigit(folded[end - 1])
            && (
                char.IsLetterOrDigit(folded[end])
                || (
                    char.IsDigit(folded[end - 1])
                    && folded[end] is '.' or ','
                    && end + 1 < folded.Length
                    && char.IsDigit(folded[end + 1])
                )
            );
        return !cutAtStart && !cutAtEnd;
    }

    [GeneratedRegex(
        @"\A\s*---[ \t]*\r?\n[\w-]+:.*?\r?\n---[ \t]*(?:\r?\n|\z)",
        RegexOptions.Singleline,
        1000
    )]
    private static partial Regex FrontMatter();

    [GeneratedRegex(@"[\uD800-\uDFFF\uFFFE\uFFFF]", RegexOptions.None, 1000)]
    private static partial Regex Unnormalizable();

    [GeneratedRegex(@"\]\([^)]*\)", RegexOptions.None, 1000)]
    private static partial Regex LinkTargets();

    [GeneratedRegex("[“”„«»\"'’‘`´]", RegexOptions.None, 1000)]
    private static partial Regex Marks();

    [GeneratedRegex("[‐-―−]", RegexOptions.None, 1000)]
    private static partial Regex Dashes();

    [GeneratedRegex(@"[*_#|\[\]\\>]", RegexOptions.None, 1000)]
    private static partial Regex Markup();

    [GeneratedRegex(@"\s+", RegexOptions.None, 1000)]
    private static partial Regex Spaces();

    [GeneratedRegex(" (?=[:;,.!?%])", RegexOptions.None, 1000)]
    private static partial Regex SpaceBeforePunctuation();

    [GeneratedRegex(@"^(?:#{1,6}\s+\S.*|\*\*[^*]{2,80}\*\*:?)\r?$", RegexOptions.Multiline, 1000)]
    private static partial Regex Headings();

    [GeneratedRegex(
        @"scored this (?:whisky|whiskey|rum|gin|bottle|spirit)|scored this .{0,40}points|verified (?:purchase|buyer|customer)|verifizierter (?:kauf|käufer|kunde)|(?:kunden)?bewertung von .{1,40} (?:vom|am) \d|customer reviews?\b|kundenbewertungen|kundenrezension",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex ReaderHeader();

    [GeneratedRegex(
        @"^.{0,160}(?:found this (?:review )?helpful|fanden diese (?:bewertung|information|rezension) hilfreich)",
        RegexOptions.IgnoreCase | RegexOptions.Singleline,
        1000
    )]
    private static partial Regex ReaderFooter();
}
