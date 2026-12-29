namespace AmberRow.Api.Tests.Tastings;

using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;
using static TastingBrowsing;

public sealed class TastingSuggestionEndpointTests(
    PostgresServer postgres,
    PhotoStoreServer photoStore
) : IAsyncLifetime
{
    private FakeClaude? claude;

    private FakeClaude Claude =>
        claude ?? throw new InvalidOperationException("xUnit starts the fake before each test.");

    public async ValueTask InitializeAsync() => claude = await FakeClaude.Start();

    public async ValueTask DisposeAsync()
    {
        if (claude is not null)
        {
            await claude.DisposeAsync();
        }
    }

    [Fact]
    public async Task A_Member_gets_a_suggested_Tasting_and_is_charged_one()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await AddWhisky(florian, cabinet, "Aberlour", 40m);
        await AddWhisky(florian, cabinet, "Oban", 43m);
        Claude.Answer = Pouring("b2", "b1");

        using var created = await Suggest(florian, cabinet, new { bottleCount = 2, tasters = 4 });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var tasting = await Json(created);
        var id = tasting.GetProperty("id").GetGuid();
        Assert.Equal(Uri($"/api/tastings/{id}"), created.Headers.Location);
        Assert.Equal("Vom Obstgarten ans Lagerfeuer", tasting.GetProperty("title").GetString());
        Assert.Equal(
            "Aberlour, Oban",
            string.Join(
                ", ",
                tasting
                    .GetProperty("drams")
                    .EnumerateArray()
                    .Select(dram => dram.GetProperty("name").GetString())
            )
        );
        Assert.Equal(tasting.ToString(), (await Json(await Read(florian, id))).ToString());
        Assert.Equal(1, await Left(florian));
    }

    [Theory]
    [InlineData(1, 4, null, "tastings.bottle-count-out-of-range")]
    [InlineData(2, 0, null, "tastings.tasters-out-of-range")]
    [InlineData(2, 4, 201, "tastings.wish-too-long")]
    public async Task An_unacceptable_request_is_a_bad_request(
        int bottleCount,
        int tasters,
        int? wishLength,
        string code
    )
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var wish = wishLength is { } length ? new string('w', length) : null;

        using var refused = await Suggest(
            florian,
            cabinet,
            new
            {
                bottleCount,
                tasters,
                wish,
            }
        );

        await AssertProblem(refused, HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task An_unknown_Cabinet_is_not_found()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var refused = await Suggest(
            florian,
            Guid.NewGuid(),
            new { bottleCount = 2, tasters = 4 }
        );

        await AssertProblem(refused, HttpStatusCode.NotFound, "tastings.not-found");
    }

    [Fact]
    public async Task Too_few_Bottles_and_a_used_up_Allowance_are_conflicts()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await AddWhisky(florian, cabinet, "Aberlour");
        var request = new { bottleCount = 2, tasters = 4 };

        using var tooFew = await Suggest(florian, cabinet, request);
        await AssertProblem(tooFew, HttpStatusCode.Conflict, "tastings.too-few-bottles");

        await AddWhisky(florian, cabinet, "Oban");
        Claude.Answer = Pouring("b1", "b2");
        (await Suggest(florian, cabinet, request)).EnsureSuccessStatusCode();
        (await Suggest(florian, cabinet, request)).EnsureSuccessStatusCode();
        using var usedUp = await Suggest(florian, cabinet, request);
        await AssertProblem(usedUp, HttpStatusCode.Conflict, "tastings.allowance-used-up");
    }

    [Theory]
    [InlineData(500)]
    [InlineData(200)]
    public async Task A_failing_or_unusable_answer_is_unavailable_and_free(int status)
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await AddWhisky(florian, cabinet, "Aberlour");
        await AddWhisky(florian, cabinet, "Oban");
        Claude.Status = status;
        Claude.Answer = Pouring("b1", "b1");

        using var failed = await Suggest(florian, cabinet, new { bottleCount = 2, tasters = 4 });

        await AssertProblem(
            failed,
            HttpStatusCode.ServiceUnavailable,
            "tastings.suggestion-failed"
        );
        Assert.Equal(2, await Left(florian));
        Assert.Empty(await ListedTastings(florian, cabinet));
    }

    private static Task<HttpResponseMessage> Suggest(
        HttpClient browser,
        Guid cabinet,
        object request
    ) =>
        browser.PostAsJsonAsync(
            Uri($"/api/cabinets/{cabinet}/tastings/suggested"),
            request,
            Cancellation
        );

    private static async Task<int> Left(HttpClient browser) =>
        (await Json(await browser.GetAsync(Uri("/api/tastings/allowance"), Cancellation)))
            .GetProperty("remaining")
            .GetInt32();

    private static string Pouring(params string[] refs)
    {
        var suggestion = JsonSerializer.Serialize(
            new
            {
                title = "Vom Obstgarten ans Lagerfeuer",
                thread = "Heute wird es wärmer.",
                drams = refs.Select(reference => new Dictionary<string, string>(
                    StringComparer.Ordinal
                )
                {
                    ["ref"] = reference,
                    ["smoke"] = "none",
                    ["richness"] = "medium",
                    ["story"] = "Eine Geschichte.",
                    ["nose"] = "Was riecht ihr?",
                    ["palate"] = "Was schmeckt ihr?",
                    ["finish"] = "Was bleibt?",
                }),
            }
        );
        return JsonSerializer.Serialize(
            new
            {
                stop_reason = "end_turn",
                content = new[] { new { type = "text", text = suggestion } },
            }
        );
    }

    private async Task<AmberRowApp> StartApp() =>
        new(await postgres.CreateMigratedDatabase(), new FakeClock(), photoStore)
        {
            Settings =
            [
                .. Claude.Settings,
                new("Tastings:Allowance", 2.ToString(CultureInfo.InvariantCulture)),
            ],
        };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;
}
