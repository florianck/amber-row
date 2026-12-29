namespace AmberRow.Api.Tests.Tastings;

using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Logging;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;
using static TastingBrowsing;

public sealed class TastingEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
{
    [Fact]
    public async Task A_Member_lines_up_a_Tasting_and_reads_it_by_its_id()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var strong = await AddWhisky(florian, cabinet, "Ardbeg", 57.1m);
        var mild = await AddWhisky(florian, cabinet, "Balvenie", 40m);

        using var created = await LineUp(
            florian,
            cabinet,
            new
            {
                title = "Samstagabend",
                tasters = 4,
                bottleIds = new[] { strong, mild },
            }
        );

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var tasting = await Json(created);
        var id = tasting.GetProperty("id").GetGuid();
        Assert.Equal(Uri($"/api/tastings/{id}"), created.Headers.Location);
        var drams = tasting.GetProperty("drams").EnumerateArray().ToArray();
        Assert.Equal(
            $$"""{"id":"{{id}}","cabinetId":"{{cabinet}}","title":"Samstagabend","thread":null,"tasters":4,"createdAt":"2026-11-29T20:00:00+00:00","completedAt":null,"favouriteDramId":null,"drams":[{{drams[0]}},{{drams[1]}}]}""",
            tasting.ToString()
        );
        Assert.Equal(
            $$"""{"id":"{{drams[0].GetProperty("id").GetGuid()}}","bottleId":"{{mild}}","available":true,"photoUrl":null,"name":"Balvenie","producer":null,"style":null,"country":null,"region":null,"ageInYears":null,"alcoholByVolume":40.0,"smoke":null,"richness":null,"story":null,"nose":null,"palate":null,"finish":null}""",
            drams[0].ToString()
        );
        Assert.Equal(strong, drams[1].GetProperty("bottleId").GetGuid());
        Assert.Equal(tasting.ToString(), (await Json(await Read(florian, id))).ToString());
    }

    [Fact]
    public async Task Tastings_are_listed_newest_first_with_the_names_of_their_Drams()
    {
        var clock = new FakeClock();
        await using var app = await StartApp(clock);
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var mild = await AddWhisky(florian, cabinet, "Balvenie", 40m);
        var strong = await AddWhisky(florian, cabinet, "Ardbeg", 57.1m);
        var older = await LineUp(florian, cabinet, "Freitag", strong, mild);
        clock.Advance(TimeSpan.FromHours(1));
        var newer = await LineUp(florian, cabinet, "Samstag", strong, mild);

        var listed = await ListedTastings(florian, cabinet);

        Assert.Equal(2, listed.Length);
        Assert.Equal(
            $$"""{"id":"{{newer.GetProperty("id").GetGuid()}}","title":"Samstag","tasters":4,"createdAt":"2026-11-29T21:00:00+00:00","completedAt":null,"drams":[{"name":"Balvenie","photoUrl":null},{"name":"Ardbeg","photoUrl":null}],"favouriteName":null}""",
            listed[0].ToString()
        );
        Assert.Equal(older.GetProperty("id").GetGuid(), listed[1].GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task A_moved_Bottle_leaves_its_Dram_without_a_photo()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var home = await CreateCabinet(florian);
        var office = await CreateCabinet(florian);
        var mild = await AddWhisky(florian, home, "Balvenie", 40m);
        var strong = await AddWhisky(florian, home, "Ardbeg", 57.1m);
        var key = await GivePhoto(florian, mild);
        var tasting = await LineUp(florian, home, "Samstag", mild, strong);
        var id = tasting.GetProperty("id").GetGuid();
        var url = $"{photoStore.PublicBaseUrl}/{key}";
        Assert.Equal(url, FirstDram(tasting).GetProperty("photoUrl").GetString());
        var listed = Assert.Single(await ListedTastings(florian, home));
        Assert.Equal(url, FirstDram(listed).GetProperty("photoUrl").GetString());

        await Json(await Edit(florian, mild, new { cabinetId = office }));

        listed = Assert.Single(await ListedTastings(florian, home));
        Assert.Equal("""{"name":"Balvenie","photoUrl":null}""", FirstDram(listed).ToString());
        var dram = FirstDram(await Json(await Read(florian, id)));
        Assert.Equal(JsonValueKind.Null, dram.GetProperty("photoUrl").ValueKind);
        Assert.Equal(JsonValueKind.Null, dram.GetProperty("bottleId").ValueKind);
        Assert.False(dram.GetProperty("available").GetBoolean());
    }

    [Fact]
    public async Task A_deleted_Tasting_is_gone()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var tasting = await LineUp(
            florian,
            cabinet,
            "Samstag",
            await AddWhisky(florian, cabinet, "Ardbeg"),
            await AddWhisky(florian, cabinet, "Balvenie")
        );
        var id = tasting.GetProperty("id").GetGuid();

        using var deleted = await Discard(florian, id);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty(await ListedTastings(florian, cabinet));
        await AssertProblem(await Read(florian, id), HttpStatusCode.NotFound, "tastings.not-found");
        await AssertProblem(
            await Discard(florian, id),
            HttpStatusCode.NotFound,
            "tastings.not-found"
        );
    }

    [Fact]
    public async Task A_Tasting_that_breaks_a_rule_is_a_bad_request()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        Guid[] two =
        [
            await AddWhisky(florian, cabinet, "Ardbeg"),
            await AddWhisky(florian, cabinet, "Balvenie"),
        ];

        (object Body, string Code)[] refused =
        [
            (new { tasters = 4, bottleIds = two }, "tastings.title-invalid"),
            (new { title = "Samstag", bottleIds = two }, "tastings.tasters-out-of-range"),
            (new { title = "Samstag", tasters = 4 }, "tastings.bottle-count-out-of-range"),
            (
                new
                {
                    title = "Samstag",
                    tasters = 4,
                    bottleIds = new[] { two[0], two[0] },
                },
                "tastings.bottle-repeated"
            ),
        ];

        foreach (var (body, code) in refused)
        {
            await AssertProblem(
                await LineUp(florian, cabinet, body),
                HttpStatusCode.BadRequest,
                code
            );
        }

        Assert.Empty(await ListedTastings(florian, cabinet));
    }

    [Fact]
    public async Task Listing_takes_as_many_queries_for_three_Tastings_as_for_one()
    {
        await using var app = await postgres.StartApp(photoStore: photoStore);
        var queries = new ConcurrentQueue<string>();
        await using var observed = app.WithWebHostBuilder(builder =>
            builder.ConfigureLogging(logging =>
                logging
                    .AddProvider(new QueryRecorder(queries))
                    .AddFilter<QueryRecorder>(QueryRecorder.Category, LogLevel.Information)
            )
        );
        using var florian = observed.CreateClient(
            new() { BaseAddress = new Uri("https://localhost") }
        );
        using var registered = await florian.PostAsJsonAsync(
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
        var cabinet = await CreateCabinet(florian);
        Guid[] two =
        [
            await AddWhisky(florian, cabinet, "Ardbeg"),
            await AddWhisky(florian, cabinet, "Balvenie"),
        ];
        await LineUp(florian, cabinet, "Eins", two);
        queries.Clear();
        await ListedTastings(florian, cabinet);
        var forOne = queries.Count;
        await LineUp(florian, cabinet, "Zwei", two);
        await LineUp(florian, cabinet, "Drei", two);
        queries.Clear();

        Assert.Equal(3, (await ListedTastings(florian, cabinet)).Length);

        Assert.NotEqual(0, forOne);
        Assert.Equal(forOne, queries.Count);
    }

    private static JsonElement FirstDram(JsonElement tasting) =>
        tasting.GetProperty("drams").EnumerateArray().First();

    private static async Task<string> GivePhoto(HttpClient browser, Guid bottle)
    {
        using var file = new ByteArrayContent([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46]);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        using var form = new MultipartFormDataContent { { file, "photo", "bottle.jpg" } };
        var key = (await Json(await browser.PostAsync(Uri("/api/photos"), form, Cancellation)))
            .GetProperty("key")
            .GetString()
            ?? throw new InvalidOperationException("No Photo key.");
        (
            await browser.PostAsJsonAsync(
                Uri($"/api/bottles/{bottle}/photos"),
                new { key },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
        return key;
    }

    private async Task<AmberRowApp> StartApp(FakeClock? clock = null) =>
        new(await postgres.CreateMigratedDatabase(), clock ?? new FakeClock(), photoStore);

    private sealed class QueryRecorder(ConcurrentQueue<string> queries) : ILoggerProvider, ILogger
    {
        public const string Category = "Microsoft.EntityFrameworkCore.Database.Command";

        private const int CommandExecuted = 20101;

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter
        )
        {
            if (eventId.Id == CommandExecuted)
            {
                queries.Enqueue(formatter(state, exception));
            }
        }

        public void Dispose() { }
    }
}
