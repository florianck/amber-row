namespace AmberRow.Infrastructure.Tests.Menus;

using System.Text.RegularExpressions;
using AmberRow.Application.Menus;
using AmberRow.Infrastructure.Tests.Testing;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Tokens;
using static AmberRow.Infrastructure.Tests.Testing.PrintedMenus;

public sealed partial class PrintedMenuRendererTests : IDisposable
{
    // ISO 216 A5 in PDF points (1/72 inch): 148 mm × 210 mm.
    private const double A5Width = 419.53;
    private const double A5Height = 595.28;
    private const double PointsPerMillimetre = 72 / 25.4;
    private const long WellBelowTheResponseLimit = 3 * 1024 * 1024;

    private readonly PrintedMenuRendering rendering = new();

    [Fact]
    public void The_whole_Printed_Menu_has_A5_portrait_pages_the_Cover_Page_first()
    {
        using var pdf = Render(
            PrintedMenu.Whole(
                CoverOf(rendering),
                [PageOf(Named("Ardbeg Uigeadail", 1)), PageOf(Named("Lagavulin 16", 2))]
            )
        );

        Assert.Equal(3, pdf.NumberOfPages);
        Assert.All(pdf.GetPages(), page =>
        {
            Assert.Equal(A5Width, page.Width, 0.5);
            Assert.Equal(A5Height, page.Height, 0.5);
        });
    }

    [Fact]
    public void No_page_carries_a_page_number()
    {
        using var pdf = Render(
            PrintedMenu.Whole(
                CoverOf(rendering),
                [
                    .. Enumerable
                        .Range(1, 3)
                        .Select(number => PageOf(Named($"Bottle {number}", number))),
                ]
            )
        );

        Assert.All(pdf.GetPages(), page =>
            Assert.DoesNotContain(LinesOf(page), line => PageNumber().IsMatch(line))
        );
    }

    [Fact]
    public void The_design_typefaces_are_embedded()
    {
        using var pdf = Render(PrintedMenu.Whole(CoverOf(rendering), [PageOf(Metaxa)]));

        Assert.Superset(
            new HashSet<string>(StringComparer.Ordinal)
            {
                "PlayfairDisplay-Bold",
                "PlayfairDisplay-Italic",
                "CormorantGaramond-MediumItalic",
                "CormorantSC-SemiBold",
                "Inter-Regular",
            },
            FontsIn(pdf, embeddedAsTrueType: true)
        );
    }

    [Fact]
    public void A_name_with_characters_the_typefaces_lack_still_prints_through_the_fallback_fonts()
    {
        using var pdf = Render(
            PrintedMenu.MenuPageOnly(PageOf(Named("Ούζο Πλωμαρίου 🥃 ✦ 山崎", 1)))
        );

        var page = Assert.Single(pdf.GetPages());
        Assert.Contains("Ούζο", page.Text, StringComparison.Ordinal);
        Assert.Superset(
            new HashSet<string>(StringComparer.Ordinal)
            {
                "NotoSans-Regular",
                "NotoEmoji-Regular",
                "NotoSansJP-Regular",
            },
            FontsIn(pdf, embeddedAsTrueType: false)
        );
    }

    [Fact]
    public void The_QR_code_on_the_Cover_Page_is_at_least_30_mm_wide_and_links_to_the_Menu()
    {
        using var pdf = Render(PrintedMenu.CoverPageOnly(CoverOf(rendering)));

        var link = Assert.Single(pdf.GetPage(1).GetHyperlinks());
        Assert.Equal($"{PrintedMenuRendering.PublicBaseUrl}/menu/{Cabinet}", link.Uri);
        Assert.True(link.Bounds.Width >= 30 * PointsPerMillimetre, $"{link.Bounds.Width} pt");
        Assert.Equal(link.Bounds.Width, link.Bounds.Height, 0.5);
    }

    [Fact]
    public void A_long_description_still_fits_on_the_Bottles_one_Menu_Page()
    {
        var talkative = Metaxa with
        {
            Description = string.Join(
                ' ',
                Enumerable.Repeat("Weich, rund und warm, mit Noten von Honig.", 60)
            ),
        };

        using var pdf = Render(
            PrintedMenu.MenuPageOnly(PageOf(talkative, BottlePhotos.Portrait(300, 400)))
        );

        Assert.Equal(1, pdf.NumberOfPages);
    }

    [Theory]
    [InlineData(null, 250)]
    [InlineData(150, 150)]
    public void Photos_are_printed_at_no_more_than_the_configured_resolution(
        int? configured,
        int cap
    )
    {
        using var configuredRendering = new PrintedMenuRendering(configured);
        using var pdf = PdfDocument.Open(
            configuredRendering
                .Renderer.Render(PrintedMenu.MenuPageOnly(PageOf(Metaxa, BottlePhotos.Portrait())))
                .ToArray()
        );

        var photo = Assert.Single(pdf.GetPage(1).GetImages());
        var dpi = photo.WidthInSamples / (photo.BoundingBox.Width / 72);
        Assert.InRange(dpi, cap - 10, cap + 1);
    }

    [Fact]
    public void A_realistic_whole_Printed_Menu_stays_well_below_the_hosts_response_limit()
    {
        var printed = rendering.Renderer.Render(
            PrintedMenu.Whole(
                CoverOf(rendering),
                [
                    .. Enumerable
                        .Range(1, 25)
                        .Select(number =>
                            PageOf(
                                Named($"Bottle {number}", number),
                                BottlePhotos.Portrait(seed: number)
                            )
                        ),
                ]
            )
        );

        Assert.True(printed.Length < WellBelowTheResponseLimit, $"{printed.Length:N0} bytes");
    }

    [Fact]
    public void The_same_Menu_always_prints_the_same_bytes()
    {
        var printedMenu = PrintedMenu.Whole(CoverOf(rendering), [PageOf(Metaxa)]);

        Assert.Equal(
            rendering.Renderer.Render(printedMenu).ToArray(),
            rendering.Renderer.Render(printedMenu).ToArray()
        );
    }

    public void Dispose() => rendering.Dispose();

    private PdfDocument Render(PrintedMenu printedMenu) =>
        PdfDocument.Open(rendering.Renderer.Render(printedMenu).ToArray());

    private static IEnumerable<string> LinesOf(UglyToad.PdfPig.Content.Page page) =>
        page.GetWords()
            .GroupBy(word => Math.Round(word.BoundingBox.Bottom))
            .Select(line =>
                string.Join(
                    ' ',
                    line.OrderBy(word => word.BoundingBox.Left).Select(word => word.Text)
                )
            );

    private static HashSet<string> FontsIn(PdfDocument pdf, bool embeddedAsTrueType) =>
        [
            .. pdf
                .Structure.CrossReferenceTable.ObjectOffsets.Keys.Select(reference =>
                    pdf.Structure.GetObject(reference).Data
                )
                .OfType<DictionaryToken>()
                .Where(dictionary =>
                    dictionary.Data.GetValueOrDefault("Type")
                        is NameToken { Data: "FontDescriptor" }
                    && (!embeddedAsTrueType || dictionary.Data.ContainsKey("FontFile2"))
                )
                .Select(descriptor => descriptor.Data.GetValueOrDefault("FontName"))
                .OfType<NameToken>()
                .Select(name =>
                    name.Data[(name.Data.IndexOf('+', StringComparison.Ordinal) + 1)..]
                ),
        ];

    [GeneratedRegex(
        @"^\s*(Seite\s+)?\d+(\s*(/|von)\s*\d+)?\s*$",
        RegexOptions.IgnoreCase | RegexOptions.ExplicitCapture,
        matchTimeoutMilliseconds: 1000
    )]
    private static partial Regex PageNumber();
}
