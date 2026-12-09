namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class PhotoEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
{
    private const string Password = "correct horse battery";
    private const int MaximumBytes = 4 * 1024 * 1024;

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task An_uploaded_photo_gets_a_new_key_that_a_new_Bottle_keeps_as_its_Main_Photo()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        using var uploaded = await Upload(florian, Jpeg, "image/jpeg");

        Assert.Equal(HttpStatusCode.Created, uploaded.StatusCode);
        var key = (await Json(uploaded)).GetProperty("key").GetString();
        Assert.Matches("^[0-9a-f]{32}$", key);
        var bottle = await Json(
            await florian.PostAsJsonAsync(
                Uri($"/api/cabinets/{cabinet}/bottles"),
                new
                {
                    name = "Metaxa 12 Stars",
                    spiritCategory = "brandy-and-cognac",
                    photos = new[] { key },
                },
                Cancellation
            )
        );
        var photoUrl = $"{photoStore.PublicBaseUrl}/{key}";
        Assert.Equal(
            $$"""[{"key":"{{key}}","url":"{{photoUrl}}","main":true}]""",
            bottle.GetProperty("photos").GetRawText()
        );
        var listed = Assert.Single(
            (
                await Json(
                    await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            ).EnumerateArray()
        );
        Assert.Equal(photoUrl, listed.GetProperty("photoUrl").GetString());
        using var browser = new HttpClient();
        Assert.Equal(Jpeg, await browser.GetByteArrayAsync(new Uri(photoUrl), Cancellation));
    }

    [Fact]
    public async Task Adding_starring_and_removing_photos_answer_with_the_Bottle_Main_Photo_first()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = await Json(await AddBottle(florian, cabinet, photo: null));
        Assert.Equal("[]", bottle.GetProperty("photos").GetRawText());
        var id = bottle.GetProperty("id").GetGuid();
        var front = await UploadedKey(florian);
        var back = await UploadedKey(florian);

        await Json(await AddPhoto(florian, id, front));
        var added = await Json(await AddPhoto(florian, id, back));
        var starred = await Json(await MarkAsMainPhoto(florian, id, back));
        var listed = Assert.Single(
            (
                await Json(
                    await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            ).EnumerateArray()
        );
        var removed = await Json(await RemovePhoto(florian, id, back));

        Assert.Equal(
            $"[{PhotoJson(front, main: true)},{PhotoJson(back, main: false)}]",
            added.GetProperty("photos").GetRawText()
        );
        Assert.Equal(
            $"[{PhotoJson(back, main: true)},{PhotoJson(front, main: false)}]",
            starred.GetProperty("photos").GetRawText()
        );
        Assert.Equal(
            $"{photoStore.PublicBaseUrl}/{back}",
            listed.GetProperty("photoUrl").GetString()
        );
        Assert.Equal(
            $"[{PhotoJson(front, main: true)}]",
            removed.GetProperty("photos").GetRawText()
        );
        Assert.Equal(
            removed.ToString(),
            (await Json(await florian.GetAsync(Uri($"/api/bottles/{id}"), Cancellation))).ToString()
        );
    }

    [Fact]
    public async Task The_photo_sub_resources_refuse_with_problem_details()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var main = await UploadedKey(florian);
        var id = (await Json(await AddBottle(florian, await CreateCabinet(florian), main)))
            .GetProperty("id")
            .GetGuid();
        await Json(await AddPhoto(florian, id, await UploadedKey(florian)));
        await Json(await AddPhoto(florian, id, await UploadedKey(florian)));
        var unknown = new string('a', 32);

        await AssertProblem(
            await AddPhoto(florian, id, await UploadedKey(florian)),
            HttpStatusCode.BadRequest,
            "bottles.too-many-photos"
        );
        await AssertProblem(
            await AddPhoto(florian, id, "not-a-key"),
            HttpStatusCode.BadRequest,
            "photos.key-invalid"
        );
        await AssertProblem(
            await RemovePhoto(florian, id, unknown),
            HttpStatusCode.NotFound,
            "photos.not-found"
        );
        await AssertProblem(
            await RemovePhoto(florian, id, "NOT-A-KEY"),
            HttpStatusCode.BadRequest,
            "photos.key-invalid"
        );
        await AssertProblem(
            await MarkAsMainPhoto(florian, id, unknown),
            HttpStatusCode.NotFound,
            "photos.not-found"
        );
        await AssertProblem(
            await MarkAsMainPhoto(florian, id, "not-a-key"),
            HttpStatusCode.BadRequest,
            "photos.key-invalid"
        );
        await AssertProblem(
            await MarkAsMainPhoto(florian, Guid.NewGuid(), main),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
    }

    [Theory]
    [InlineData("not-a-key", HttpStatusCode.BadRequest, "photos.key-invalid")]
    [InlineData(
        "0123456789ABCDEF0123456789ABCDEF",
        HttpStatusCode.BadRequest,
        "photos.key-invalid"
    )]
    [InlineData("0123456789abcdef0123456789abcdef", HttpStatusCode.NotFound, "photos.not-found")]
    public async Task A_new_Bottle_refuses_a_photo_key_the_store_never_handed_out(
        string key,
        HttpStatusCode status,
        string code
    )
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var stored = await UploadedKey(florian);

        await AssertProblem(
            await AddBottle(florian, cabinet, [stored, key], mainPhoto: null),
            status,
            code
        );
        await AssertProblem(
            await AddBottle(florian, cabinet, [stored], mainPhoto: key),
            status,
            code
        );
    }

    [Fact]
    public async Task A_new_Bottle_takes_several_photos_and_answers_with_the_starred_Main_Photo_first()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var front = await UploadedKey(florian);
        var back = await UploadedKey(florian);

        using var added = await AddBottle(florian, cabinet, [front, back], mainPhoto: back);

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.Equal(
            $"[{PhotoJson(back, main: true)},{PhotoJson(front, main: false)}]",
            (await Json(added)).GetProperty("photos").GetRawText()
        );
    }

    [Fact]
    public async Task A_new_Bottle_refuses_a_fourth_photo_and_a_photo_twice_with_problem_details()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        string[] four =
        [
            await UploadedKey(florian),
            await UploadedKey(florian),
            await UploadedKey(florian),
            await UploadedKey(florian),
        ];

        await AssertProblem(
            await AddBottle(florian, cabinet, four, mainPhoto: null),
            HttpStatusCode.BadRequest,
            "bottles.too-many-photos"
        );
        await AssertProblem(
            await AddBottle(florian, cabinet, [four[0], four[0]], mainPhoto: null),
            HttpStatusCode.BadRequest,
            "photos.key-reused"
        );
    }

    [Fact]
    public async Task A_new_Bottle_with_the_former_single_photo_is_refused_rather_than_added_without_it()
    {
        await using var app = await postgres.StartProductionApp(
            [new("Auth:BootstrapCode", AmberRowApp.BootstrapCode)],
            _ => { }
        );
        using var florian = await SignedInFirstOwnerIn(app);
        var cabinet = await CreateCabinet(florian);

        using var refused = await florian.PostAsJsonAsync(
            Uri($"/api/cabinets/{cabinet}/bottles"),
            new
            {
                name = "Monkey 47",
                spiritCategory = "gin",
                photo = new string('a', 32),
            },
            Cancellation
        );

        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Empty(
            (
                await Json(
                    await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            ).EnumerateArray()
        );
    }

    [Theory]
    [InlineData("image/gif")]
    [InlineData("image/jpeg")]
    public async Task A_file_that_is_no_JPEG_PNG_or_WebP_is_refused_whatever_it_claims_to_be(
        string claimed
    )
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await Upload(florian, "GIF89a\u0001\u0000\u0001\u0000"u8.ToArray(), claimed),
            HttpStatusCode.BadRequest,
            "photos.unsupported-format"
        );
    }

    [Fact]
    public async Task An_upload_without_a_photo_is_refused()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var name = new StringContent("Metaxa");
        using var form = new MultipartFormDataContent { { name, "name" } };

        await AssertProblem(
            await florian.PostAsync(Uri("/api/photos"), form, Cancellation),
            HttpStatusCode.BadRequest,
            "photos.unsupported-format"
        );
    }

    [Fact]
    public async Task A_photo_over_four_megabytes_is_refused()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var tooLarge = new byte[MaximumBytes + 1];
        Jpeg.CopyTo(tooLarge, 0);

        await AssertProblem(
            await Upload(florian, tooLarge, "image/jpeg"),
            HttpStatusCode.BadRequest,
            "photos.too-large"
        );
    }

    [Fact]
    public async Task An_upload_far_over_four_megabytes_is_refused_as_too_large_a_request()
    {
        await using var app = await postgres.StartApp();
        app.UseKestrel(port: 0);
        app.StartServer();
        using var kestrel = app.CreateDefaultClient();
        using var waitsForContinue = new SocketsHttpHandler
        {
            Expect100ContinueTimeout = Timeout.InfiniteTimeSpan,
        };
        using var browser = new HttpClient(waitsForContinue) { BaseAddress = kestrel.BaseAddress };
        using var registered = await browser.PostAsJsonAsync(
            Uri("/api/auth/register"),
            new
            {
                username = "florian",
                password = Password,
                bootstrapCode = AmberRowApp.BootstrapCode,
            },
            Cancellation
        );
        registered.EnsureSuccessStatusCode();
        var session = registered.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        using var file = new ByteArrayContent(new byte[2 * MaximumBytes]);
        using var form = new MultipartFormDataContent { { file, "photo", "bottle.jpg" } };
        using var upload = new HttpRequestMessage(HttpMethod.Post, Uri("/api/photos"))
        {
            Content = form,
        };
        upload.Headers.Add("Cookie", session);
        upload.Headers.ExpectContinue = true;

        using var refused = await browser.SendAsync(upload, Cancellation);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, refused.StatusCode);
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_uploads_adds_stars_replaces_or_removes_a_photo()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();
        var bottle = Guid.NewGuid();
        var key = new string('a', 32);

        await AssertProblem(
            await Upload(stranger, Jpeg, "image/jpeg"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.PostAsJsonAsync(
                Uri($"/api/bottles/{bottle}/photos"),
                new { key },
                Cancellation
            ),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.PutAsJsonAsync(
                Uri($"/api/bottles/{bottle}/main-photo"),
                new { key },
                Cancellation
            ),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.DeleteAsync(Uri($"/api/bottles/{bottle}/photos/{key}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await ReplacePhoto(stranger, bottle, key, key),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task Bottles_without_photos_work_while_no_photo_store_is_configured()
    {
        await using var app = await postgres.StartProductionApp(
            [new("Auth:BootstrapCode", AmberRowApp.BootstrapCode)],
            _ => { }
        );
        using var florian = await SignedInFirstOwnerIn(app);
        var cabinet = await CreateCabinet(florian);

        using var added = await florian.PostAsJsonAsync(
            Uri($"/api/cabinets/{cabinet}/bottles"),
            new { name = "Monkey 47", spiritCategory = "gin" },
            Cancellation
        );

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
    }

    private static async Task<HttpClient> SignedInFirstOwnerIn(ProductionApp app)
    {
        var florian = app.CreateClient(new() { BaseAddress = new("https://localhost") });
        (
            await florian.PostAsJsonAsync(
                Uri("/api/auth/register"),
                new
                {
                    username = "florian",
                    password = Password,
                    bootstrapCode = AmberRowApp.BootstrapCode,
                },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
        return florian;
    }

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static async Task<HttpResponseMessage> Upload(
        HttpClient browser,
        byte[] photo,
        string mediaType
    )
    {
        using var file = new ByteArrayContent(photo);
        file.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        using var form = new MultipartFormDataContent { { file, "photo", "bottle.jpg" } };
        return await browser.PostAsync(Uri("/api/photos"), form, Cancellation);
    }

    private string PhotoJson(string key, bool main) =>
        $$"""{"key":"{{key}}","url":"{{photoStore.PublicBaseUrl}}/{{key}}","main":{{(main ? "true" : "false")}}}""";

    private static Task<HttpResponseMessage> AddBottle(
        HttpClient browser,
        Guid cabinet,
        string? photo
    ) => AddBottle(browser, cabinet, photo is null ? [] : [photo], mainPhoto: null);

    private static Task<HttpResponseMessage> AddBottle(
        HttpClient browser,
        Guid cabinet,
        string[] photos,
        string? mainPhoto
    ) =>
        browser.PostAsJsonAsync(
            Uri($"/api/cabinets/{cabinet}/bottles"),
            new
            {
                name = "Monkey 47",
                spiritCategory = "gin",
                photos,
                mainPhoto,
            },
            Cancellation
        );

    private static Task<HttpResponseMessage> AddPhoto(
        HttpClient browser,
        Guid bottle,
        string key
    ) => browser.PostAsJsonAsync(Uri($"/api/bottles/{bottle}/photos"), new { key }, Cancellation);

    private static Task<HttpResponseMessage> MarkAsMainPhoto(
        HttpClient browser,
        Guid bottle,
        string key
    ) =>
        browser.PutAsJsonAsync(Uri($"/api/bottles/{bottle}/main-photo"), new { key }, Cancellation);

    private static Task<HttpResponseMessage> RemovePhoto(
        HttpClient browser,
        Guid bottle,
        string key
    ) => browser.DeleteAsync(Uri($"/api/bottles/{bottle}/photos/{key}"), Cancellation);

    private static Task<HttpResponseMessage> ReplacePhoto(
        HttpClient browser,
        Guid bottle,
        string key,
        string replacement
    ) =>
        browser.PutAsJsonAsync(
            Uri($"/api/bottles/{bottle}/photos/{key}"),
            new { key = replacement },
            Cancellation
        );

    private static async Task<string> UploadedKey(HttpClient browser) =>
        (await Json(await Upload(browser, Png, "image/png"))).GetProperty("key").GetString()
        ?? throw new InvalidOperationException("An upload answers with its key.");

    private static async Task<Guid> CreateCabinet(HttpClient browser) =>
        (
            await Json(
                await browser.PostAsJsonAsync(
                    Uri("/api/cabinets"),
                    new { name = "Zuhause" },
                    Cancellation
                )
            )
        )
            .GetProperty("id")
            .GetGuid();

    private static async Task<HttpClient> SignedInFirstOwner(AmberRowApp app)
    {
        var browser = app.CreateBrowser();
        (
            await browser.PostAsJsonAsync(
                Uri("/api/auth/register"),
                new
                {
                    username = "florian",
                    password = Password,
                    bootstrapCode = AmberRowApp.BootstrapCode,
                },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
        return browser;
    }

    private static async Task<JsonElement> Json(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
    }

    private static async Task AssertProblem(
        HttpResponseMessage response,
        HttpStatusCode status,
        string code
    )
    {
        Assert.Equal(status, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
        Assert.Equal(code, problem.GetProperty("code").GetString());
    }
}
