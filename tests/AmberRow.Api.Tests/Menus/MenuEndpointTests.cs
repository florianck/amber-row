namespace AmberRow.Api.Tests.Menus;

using System.Net;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class MenuEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task A_Guest_reads_the_Menu_without_the_private_note_or_anything_about_the_Owner()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var metaxa = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();
        using var guest = app.CreateBrowser();

        using var response = await guest.GetAsync(Uri($"/api/menus/{cabinet}"), Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            $$"""{"cabinetName":"Zuhause","sections":[{"spiritCategory":"brandy-and-cognac","bottles":[{"id":"{{metaxa}}","name":"Metaxa 12 Stars","producer":"Metaxa","spiritCategory":"brandy-and-cognac","style":"Amber Spirit","country":"GR","region":"Attika","ageInYears":12,"alcoholByVolume":40.5,"volumeInMillilitres":700,"photoUrl":null,"description":"Griechischer Brandy","nose":"Honig","palate":"Karamell","finish":"Warm"}]}]}""",
            (await Json(response)).ToString()
        );
    }

    [Fact]
    public async Task A_Guest_never_learns_a_Bottles_Stock()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await Add(
            florian,
            cabinet,
            new
            {
                name = "Monkey 47",
                spiritCategory = "gin",
                stock = 4,
            }
        );
        using var guest = app.CreateBrowser();

        using var response = await guest.GetAsync(Uri($"/api/menus/{cabinet}"), Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var menu = await response.Content.ReadAsStringAsync(Cancellation);
        Assert.Contains("Monkey 47", menu, StringComparison.Ordinal);
        Assert.DoesNotContain("stock", menu, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task An_unknown_Cabinet_has_no_Menu()
    {
        await using var app = await postgres.StartApp();
        using var guest = app.CreateBrowser();

        await AssertProblem(
            await guest.GetAsync(Uri($"/api/menus/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.not-found"
        );
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await guest.GetAsync(Uri("/api/menus/zuhause"), Cancellation)).StatusCode
        );
    }

    [Fact]
    public async Task The_Owner_gets_the_Menu_link_from_the_configured_address_not_from_the_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var link = await Json(
            await florian.GetAsync(Uri($"/api/menus/{cabinet}/link"), Cancellation)
        );

        Assert.Equal(
            $"{AmberRowApp.PublicBaseUrl}/menu/{cabinet}",
            link.GetProperty("address").GetString()
        );
        var qrCode = link.GetProperty("qrCode");
        Assert.True(qrCode.GetProperty("size").GetInt32() > 0);
        Assert.StartsWith("M", qrCode.GetProperty("path").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Only_the_Owner_of_the_Cabinet_gets_its_Menu_link()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        using var guest = app.CreateBrowser();

        await AssertProblem(
            await niko.GetAsync(Uri($"/api/menus/{cabinet}/link"), Cancellation),
            HttpStatusCode.NotFound,
            "menus.not-found"
        );
        await AssertProblem(
            await guest.GetAsync(Uri($"/api/menus/{cabinet}/link"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task The_Menu_of_a_Bottle_without_texts_has_empty_ones()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await Add(florian, cabinet, new { name = "Monkey 47", spiritCategory = "gin" });
        using var guest = app.CreateBrowser();

        var bottle = (await Json(await guest.GetAsync(Uri($"/api/menus/{cabinet}"), Cancellation)))
            .GetProperty("sections")[0]
            .GetProperty("bottles")[0];

        Assert.Equal(JsonValueKind.Null, bottle.GetProperty("description").ValueKind);
        Assert.Equal(JsonValueKind.Null, bottle.GetProperty("producer").ValueKind);
    }
}
