namespace AmberRow.Api.Tests.Autofill;

using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Bottles;
using AmberRow.Api.Tests.Testing;
using Microsoft.AspNetCore.Http;

public sealed class AutofillEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
    : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private FakeClaude? claude;

    private FakeClaude Claude =>
        claude ?? throw new InvalidOperationException("xUnit starts the fake before each test.");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => claude = await FakeClaude.Start();

    public async ValueTask DisposeAsync()
    {
        if (claude is not null)
        {
            await claude.DisposeAsync();
        }
    }

    [Fact]
    public async Task Autofill_answers_each_field_as_a_value_and_source_or_null_with_the_Allowance()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var answered = await Suggest(florian, await Upload(florian));

        var suggestion = await Json(answered);
        Assert.True(suggestion.GetProperty("recognised").GetBoolean());
        var fields = suggestion.GetProperty("fields");
        Assert.Equal(
            """{"value":"Lagavulin 16","source":"label","quote":null}""",
            fields.GetProperty("name").GetRawText()
        );
        Assert.Equal(
            """{"value":"whisky","source":"label","quote":null}""",
            fields.GetProperty("spiritCategory").GetRawText()
        );
        Assert.Equal(
            """{"value":"GB","source":"model-knowledge","quote":null}""",
            fields.GetProperty("country").GetRawText()
        );
        Assert.Equal(
            """{"value":43,"source":"label","quote":null}""",
            fields.GetProperty("alcoholByVolume").GetRawText()
        );
        Assert.Equal(JsonValueKind.Null, fields.GetProperty("region").ValueKind);
        Assert.Equal(JsonValueKind.Null, fields.GetProperty("finish").ValueKind);
        Assert.Equal(
            """{"remaining":1,"total":2,"month":"2026-11","lookups":{"remaining":10,"total":10}}""",
            suggestion.GetProperty("allowance").GetRawText()
        );
    }

    [Fact]
    public async Task Autofill_of_the_label_only_answers_the_words_read_and_counts_as_one_Autofill()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var answered = await florian.PostAsJsonAsync(
            Uri("/api/autofill"),
            new { photos = new[] { await Upload(florian) }, labelOnly = true },
            Cancellation
        );

        var suggestion = await Json(answered);
        var fields = suggestion.GetProperty("fields");
        Assert.Equal(
            """{"value":"Lagavulin 16","source":"label","quote":"Lagavulin 16"}""",
            fields.GetProperty("name").GetRawText()
        );
        Assert.Equal(JsonValueKind.Null, fields.GetProperty("country").ValueKind);
        Assert.Equal(
            """{"remaining":1,"total":2,"month":"2026-11","lookups":{"remaining":10,"total":10}}""",
            suggestion.GetProperty("allowance").GetRawText()
        );
    }

    [Fact]
    public async Task Autofill_reads_several_photos_in_one_call_that_costs_one_Autofill()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var answered = await Suggest(
            florian,
            [await Upload(florian), await Upload(florian), await Upload(florian)]
        );

        Assert.Equal(
            """{"remaining":1,"total":2,"month":"2026-11","lookups":{"remaining":10,"total":10}}""",
            (await Json(answered)).GetProperty("allowance").GetRawText()
        );
    }

    [Fact]
    public async Task One_photo_gone_from_storage_is_not_found_and_costs_nothing()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await Suggest(florian, [await Upload(florian), "0123456789abcdef0123456789abcdef"]),
            HttpStatusCode.NotFound,
            "photos.not-found"
        );

        using var allowance = await florian.GetAsync(Uri("/api/autofill/allowance"), Cancellation);
        Assert.Equal(2, (await Json(allowance)).GetProperty("remaining").GetInt32());
    }

    [Theory]
    [InlineData(0, "autofill.photo-required")]
    [InlineData(4, "autofill.too-many-photos")]
    public async Task Autofill_reads_one_to_three_photos(int count, string code)
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var photos = new List<string>();
        for (var uploaded = 0; uploaded < count; uploaded++)
        {
            photos.Add(await Upload(florian));
        }

        await AssertProblem(await Suggest(florian, [.. photos]), HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task A_body_without_photos_is_refused()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await florian.PostAsJsonAsync(
                Uri("/api/autofill"),
                new { photo = await Upload(florian) },
                Cancellation
            ),
            HttpStatusCode.BadRequest,
            "autofill.photo-required"
        );
    }

    [Fact]
    public async Task The_same_photo_twice_is_refused()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var photo = await Upload(florian);

        await AssertProblem(
            await Suggest(florian, [photo, photo]),
            HttpStatusCode.BadRequest,
            "autofill.photo-repeated"
        );
    }

    [Theory]
    [InlineData(true, JsonValueKind.String)]
    [InlineData(false, JsonValueKind.Null)]
    public async Task Only_a_scan_of_the_label_carries_a_Receipt(
        bool labelOnly,
        JsonValueKind receipt
    )
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var answered = await florian.PostAsJsonAsync(
            Uri("/api/autofill"),
            new { photos = new[] { await Upload(florian) }, labelOnly },
            Cancellation
        );

        Assert.Equal(receipt, (await Json(answered)).GetProperty("receipt").ValueKind);
    }

    [Fact]
    public async Task The_Receipt_of_a_label_scan_gives_the_saved_values_their_label_Proof()
    {
        Claude.Answer = FakeClaude
            .Recognising("Lagavulin 16")
            .Replace(
                "\"fromLabel\"",
                "\"spiritCategoryQuote\":\"Single Malt Whisky\",\"alcoholByVolumeQuote\":\"43% vol\",\"fromLabel\"",
                StringComparison.Ordinal
            );
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var scanned = await florian.PostAsJsonAsync(
            Uri("/api/autofill"),
            new { photos = new[] { await Upload(florian) }, labelOnly = true },
            Cancellation
        );
        var receipt = (await Json(scanned)).GetProperty("receipt").GetString();

        var added = await Json(
            await BottleBrowsing.Add(
                florian,
                await BottleBrowsing.CreateCabinet(florian),
                new
                {
                    name = "Lagavulin 16",
                    spiritCategory = "whisky",
                    alcoholByVolume = 43,
                    receipts = new[] { receipt },
                }
            )
        );

        Assert.Equal(
            ["name:label", "spirit-category:label", "alcohol-by-volume:label"],
            added
                .GetProperty("proofs")
                .EnumerateArray()
                .Select(proof =>
                    $"{proof.GetProperty("field").GetString()}:{proof.GetProperty("kind").GetString()}"
                ),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task The_panel_reads_the_remaining_Allowance_of_the_month()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var allowance = await florian.GetAsync(Uri("/api/autofill/allowance"), Cancellation);

        Assert.Equal(
            """{"remaining":2,"total":2,"month":"2026-11","lookups":{"remaining":10,"total":10}}""",
            (await Json(allowance)).GetRawText()
        );
    }

    [Fact]
    public async Task A_used_up_Allowance_is_a_conflict()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var photo = await Upload(florian);
        (await Suggest(florian, photo)).Dispose();
        (await Suggest(florian, photo)).Dispose();

        await AssertProblem(
            await Suggest(florian, photo),
            HttpStatusCode.Conflict,
            "autofill.allowance-used-up"
        );
    }

    [Fact]
    public async Task A_used_up_Budget_is_a_conflict_of_its_own()
    {
        await using var app = await StartApp(budget: 1);
        using var florian = await SignedInFirstOwner(app);
        var photo = await Upload(florian);
        (await Suggest(florian, photo)).Dispose();

        await AssertProblem(
            await Suggest(florian, photo),
            HttpStatusCode.Conflict,
            "autofill.budget-used-up"
        );
    }

    [Fact]
    public async Task A_call_refused_by_the_workspace_spend_limit_is_a_failed_Autofill_that_costs_nothing()
    {
        Claude.Status = StatusCodes.Status400BadRequest;
        Claude.Answer = """
            {"type":"error","error":{"type":"invalid_request_error","message":"You have reached your specified workspace API usage limits."}}
            """;
        await using var app = await StartApp(budget: 1);
        using var florian = await SignedInFirstOwner(app);
        var photo = await Upload(florian);

        await AssertProblem(
            await Suggest(florian, photo),
            HttpStatusCode.ServiceUnavailable,
            "autofill.reading-failed"
        );

        Claude.Status = StatusCodes.Status200OK;
        Claude.Answer = FakeClaude.Recognising("Lagavulin 16");
        using var answered = await Suggest(florian, photo);
        Assert.Equal(
            """{"remaining":1,"total":2,"month":"2026-11","lookups":{"remaining":10,"total":10}}""",
            (await Json(answered)).GetProperty("allowance").GetRawText()
        );
    }

    [Fact]
    public async Task A_failed_reading_is_a_service_outage()
    {
        Claude.Status = StatusCodes.Status500InternalServerError;
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await Suggest(florian, await Upload(florian)),
            HttpStatusCode.ServiceUnavailable,
            "autofill.reading-failed"
        );
    }

    [Theory]
    [InlineData("not-a-key", HttpStatusCode.BadRequest, "photos.key-invalid")]
    [InlineData("0123456789abcdef0123456789abcdef", HttpStatusCode.NotFound, "photos.not-found")]
    public async Task A_photo_key_that_names_no_stored_photo_is_refused(
        string photo,
        HttpStatusCode status,
        string code
    )
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(await Suggest(florian, photo), status, code);
    }

    [Fact]
    public async Task Autofill_is_only_for_a_signed_in_Owner()
    {
        await using var app = await StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await Suggest(stranger, "0123456789abcdef0123456789abcdef"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.GetAsync(Uri("/api/autofill/allowance"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private async Task<AmberRowApp> StartApp(int budget = 10) =>
        new(await postgres.CreateMigratedDatabase(), new FakeClock(), photoStore)
        {
            Settings =
            [
                .. Claude.Settings,
                new("Autofill:Allowance", "2"),
                new("Autofill:Budget", budget.ToString(CultureInfo.InvariantCulture)),
            ],
        };

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static Task<HttpResponseMessage> Suggest(HttpClient browser, string photo) =>
        Suggest(browser, [photo]);

    private static Task<HttpResponseMessage> Suggest(HttpClient browser, string[] photos) =>
        browser.PostAsJsonAsync(Uri("/api/autofill"), new { photos }, Cancellation);

    private static async Task<string> Upload(HttpClient browser)
    {
        using var file = new ByteArrayContent(Jpeg);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        using var form = new MultipartFormDataContent { { file, "photo", "bottle.jpg" } };
        using var stored = await browser.PostAsync(Uri("/api/photos"), form, Cancellation);
        return (await Json(stored)).GetProperty("key").GetString() ?? "";
    }

    private static async Task<HttpClient> SignedInFirstOwner(AmberRowApp app)
    {
        var browser = app.CreateBrowser();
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
        using (response)
        {
            Assert.Equal(status, response.StatusCode);
            var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
            Assert.Equal(code, problem.GetProperty("code").GetString());
        }
    }
}
