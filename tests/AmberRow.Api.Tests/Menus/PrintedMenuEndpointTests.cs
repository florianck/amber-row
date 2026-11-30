namespace AmberRow.Api.Tests.Menus;

using System.Net;
using AmberRow.Api.Tests.Testing;
using UglyToad.PdfPig;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class PrintedMenuEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task The_Owner_downloads_the_whole_Printed_Menu_as_a_PDF_named_after_the_Cabinet()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await Add(florian, cabinet, Metaxa);
        await Add(florian, cabinet, new { name = "Monkey 47", spiritCategory = "gin" });

        using var response = await florian.GetAsync(
            Uri($"/api/menus/{cabinet}/printed-menu"),
            Cancellation
        );

        await AssertPdf(response, "Gedruckte Karte Zuhause.pdf", pages: 3);
    }

    [Fact]
    public async Task The_Owner_downloads_the_Cover_Page_alone()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await Add(florian, cabinet, Metaxa);

        using var response = await florian.GetAsync(
            Uri($"/api/menus/{cabinet}/cover-page"),
            Cancellation
        );

        await AssertPdf(response, "Titelseite Zuhause.pdf", pages: 1);
    }

    [Fact]
    public async Task The_Owner_downloads_one_Bottles_Menu_Page()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var metaxa = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        using var response = await florian.GetAsync(
            Uri($"/api/bottles/{metaxa}/menu-page"),
            Cancellation
        );

        await AssertPdf(response, "Kartenseite Metaxa 12 Stars.pdf", pages: 1);
    }

    [Fact]
    public async Task A_Bottle_that_is_not_on_the_Menu_has_no_Menu_Page()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();
        await Edit(florian, bottle, new { offMenu = true });

        await AssertProblem(
            await florian.GetAsync(Uri($"/api/bottles/{bottle}/menu-page"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.menu-page-not-found"
        );
    }

    [Fact]
    public async Task Only_the_signed_in_Owner_of_the_Cabinet_prints_its_Menu()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        using var guest = app.CreateBrowser();

        await AssertProblem(
            await niko.GetAsync(Uri($"/api/menus/{cabinet}/printed-menu"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.not-found"
        );
        await AssertProblem(
            await niko.GetAsync(Uri($"/api/menus/{cabinet}/cover-page"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.not-found"
        );
        await AssertProblem(
            await niko.GetAsync(Uri($"/api/bottles/{bottle}/menu-page"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.menu-page-not-found"
        );
        foreach (
            var path in new[]
            {
                $"/api/menus/{cabinet}/printed-menu",
                $"/api/menus/{cabinet}/cover-page",
                $"/api/bottles/{bottle}/menu-page",
            }
        )
        {
            await AssertProblem(
                await guest.GetAsync(Uri(path), Cancellation),
                HttpStatusCode.Unauthorized,
                "auth.signed-out"
            );
        }
    }

    private static async Task AssertPdf(HttpResponseMessage response, string fileName, int pages)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", response.Content.Headers.ContentDisposition?.DispositionType);
        Assert.Equal(fileName, response.Content.Headers.ContentDisposition?.FileNameStar);
        using var pdf = PdfDocument.Open(await response.Content.ReadAsByteArrayAsync(Cancellation));
        Assert.Equal(pages, pdf.NumberOfPages);
    }
}
