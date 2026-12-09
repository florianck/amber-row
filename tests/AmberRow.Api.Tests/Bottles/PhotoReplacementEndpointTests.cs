namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class PhotoReplacementEndpointTests(
    PostgresServer postgres,
    PhotoStoreServer photoStore
)
{
    private const string Password = "correct horse battery";
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Replacing_a_photo_answers_with_the_Bottle_the_new_key_in_the_old_ones_place()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var front = await UploadedKey(florian);
        var id = (await Json(await AddBottle(florian, await CreateCabinet(florian), front)))
            .GetProperty("id")
            .GetGuid();
        var back = await UploadedKey(florian);
        await Json(await AddPhoto(florian, id, back));
        var cropped = await UploadedKey(florian);

        var replaced = await Json(await ReplacePhoto(florian, id, front, cropped));

        Assert.Equal(
            $"[{PhotoJson(cropped, main: true)},{PhotoJson(back, main: false)}]",
            replaced.GetProperty("photos").GetRawText()
        );
        Assert.Equal(
            replaced.ToString(),
            (await Json(await florian.GetAsync(Uri($"/api/bottles/{id}"), Cancellation))).ToString()
        );
    }

    [Fact]
    public async Task Replacing_a_photo_refuses_with_problem_details()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        using var florian = await SignedInFirstOwner(app);
        var main = await UploadedKey(florian);
        var id = (await Json(await AddBottle(florian, await CreateCabinet(florian), main)))
            .GetProperty("id")
            .GetGuid();
        var unknown = new string('a', 32);

        await AssertProblem(
            await ReplacePhoto(florian, id, unknown, await UploadedKey(florian)),
            HttpStatusCode.NotFound,
            "photos.not-found"
        );
        await AssertProblem(
            await ReplacePhoto(florian, id, main, unknown),
            HttpStatusCode.NotFound,
            "photos.not-found"
        );
        await AssertProblem(
            await ReplacePhoto(florian, id, main, main),
            HttpStatusCode.BadRequest,
            "photos.key-reused"
        );
        await AssertProblem(
            await ReplacePhoto(florian, id, "not-a-key", unknown),
            HttpStatusCode.BadRequest,
            "photos.key-invalid"
        );
        await AssertProblem(
            await ReplacePhoto(florian, id, main, "not-a-key"),
            HttpStatusCode.BadRequest,
            "photos.key-invalid"
        );
        await AssertProblem(
            await ReplacePhoto(florian, Guid.NewGuid(), main, await UploadedKey(florian)),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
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
        string photo
    ) =>
        browser.PostAsJsonAsync(
            Uri($"/api/cabinets/{cabinet}/bottles"),
            new
            {
                name = "Monkey 47",
                spiritCategory = "gin",
                photos = new[] { photo },
            },
            Cancellation
        );

    private static Task<HttpResponseMessage> AddPhoto(
        HttpClient browser,
        Guid bottle,
        string key
    ) => browser.PostAsJsonAsync(Uri($"/api/bottles/{bottle}/photos"), new { key }, Cancellation);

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
