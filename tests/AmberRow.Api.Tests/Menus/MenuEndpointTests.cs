namespace AmberRow.Api.Tests.Menus;

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class MenuEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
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
            $$"""{"cabinetName":"Zuhause","sections":[{"spiritCategory":"brandy-and-cognac","bottles":[{"id":"{{metaxa}}","name":"Metaxa 12 Stars","producer":"Metaxa","spiritCategory":"brandy-and-cognac","style":"Amber Spirit","country":"GR","region":"Attika","ageInYears":12,"alcoholByVolume":40.5,"volumeInMillilitres":700,"photoUrls":[],"description":"Griechischer Brandy","nose":"Honig","palate":"Karamell","finish":"Warm"}]}]}""",
            (await Json(response)).ToString()
        );
    }

    [Fact]
    public async Task A_Guest_gets_the_addresses_of_every_photo_Main_Photo_first_and_never_their_keys()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var (front, back) = (await UploadedKey(florian), await UploadedKey(florian));
        var metaxa = (
            await Json(
                await Add(
                    florian,
                    cabinet,
                    new
                    {
                        name = "Metaxa 12 Stars",
                        spiritCategory = "brandy-and-cognac",
                        photos = new[] { front },
                    }
                )
            )
        )
            .GetProperty("id")
            .GetGuid();
        (
            await florian.PostAsJsonAsync(
                Uri($"/api/bottles/{metaxa}/photos"),
                new { key = back },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
        (
            await florian.PutAsJsonAsync(
                Uri($"/api/bottles/{metaxa}/main-photo"),
                new { key = back },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
        using var guest = app.CreateBrowser();

        using var response = await guest.GetAsync(Uri($"/api/menus/{cabinet}"), Cancellation);

        var menu = await response.Content.ReadAsStringAsync(Cancellation);
        Assert.Equal(
            $"[\"{photoStore.PublicBaseUrl}/{back}\",\"{photoStore.PublicBaseUrl}/{front}\"]",
            JsonDocument
                .Parse(menu)
                .RootElement.GetProperty("sections")[0]
                .GetProperty("bottles")[0]
                .GetProperty("photoUrls")
                .GetRawText()
        );
        Assert.DoesNotContain("\"key\"", menu, StringComparison.Ordinal);
    }

    private static async Task<string> UploadedKey(HttpClient browser)
    {
        using var file = new ByteArrayContent([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46]);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        using var form = new MultipartFormDataContent { { file, "photo", "bottle.jpg" } };
        return (await Json(await browser.PostAsync(Uri("/api/photos"), form, Cancellation)))
            .GetProperty("key")
            .GetString()
            ?? throw new InvalidOperationException("An upload answers with its key.");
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
