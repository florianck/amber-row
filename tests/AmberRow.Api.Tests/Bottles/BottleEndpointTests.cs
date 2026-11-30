namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class BottleEndpointTests(PostgresServer postgres)
{
    private const string Password = "correct horse battery";

    private static readonly object Metaxa = new
    {
        name = "Metaxa 12 Stars",
        producer = "Metaxa",
        spiritCategory = "brandy-and-cognac",
        style = "Amber Spirit",
        country = "GR",
        region = "Attika",
        ageInYears = 12,
        alcoholByVolume = 40.5m,
        volumeInMillilitres = 700,
        privateNote = "Geschenk von Niko",
        texts = new[]
        {
            new
            {
                language = "de",
                description = "Griechischer Brandy",
                nose = "Honig",
                palate = "Karamell",
                finish = "Warm",
            },
        },
    };

    [Fact]
    public async Task An_Owner_adds_a_Bottle_and_finds_it_in_its_Cabinet_and_by_its_id()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        using var added = await Add(florian, cabinet, Metaxa);

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        var bottle = await added.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
        var id = bottle.GetProperty("id").GetGuid();
        Assert.Equal(Uri($"/api/bottles/{id}"), added.Headers.Location);
        Assert.Equal(cabinet, bottle.GetProperty("cabinetId").GetGuid());
        Assert.Equal("brandy-and-cognac", bottle.GetProperty("spiritCategory").GetString());
        Assert.Equal(40.5m, bottle.GetProperty("alcoholByVolume").GetDecimal());
        Assert.True(bottle.GetProperty("onMenu").GetBoolean());
        Assert.Equal("de", bottle.GetProperty("sourceLanguage").GetString());
        var texts = Assert.Single(bottle.GetProperty("texts").EnumerateArray());
        Assert.Equal("de", texts.GetProperty("language").GetString());
        Assert.Equal("Honig", texts.GetProperty("nose").GetString());

        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{id}"), Cancellation));
        Assert.Equal(bottle.ToString(), found.ToString());

        var listed = Assert.Single(
            (
                await Json(
                    await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            ).EnumerateArray()
        );
        Assert.Equal(
            $$"""{"id":"{{id}}","name":"Metaxa 12 Stars","spiritCategory":"brandy-and-cognac","style":"Amber Spirit","ageInYears":12,"alcoholByVolume":40.5,"onMenu":true,"photoUrl":null}""",
            listed.ToString()
        );
    }

    [Fact]
    public async Task A_name_and_a_Spirit_Category_are_enough()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var bottle = await Json(
            await Add(florian, cabinet, new { name = "Monkey 47", spiritCategory = "gin" })
        );

        Assert.Equal(JsonValueKind.Null, bottle.GetProperty("producer").ValueKind);
        Assert.Equal(JsonValueKind.Null, bottle.GetProperty("alcoholByVolume").ValueKind);
        Assert.Equal(
            """{"language":"de","description":null,"nose":null,"palate":null,"finish":null}""",
            Assert.Single(bottle.GetProperty("texts").EnumerateArray()).ToString()
        );
    }

    [Theory]
    [InlineData("whisky")]
    [InlineData("brandy-and-cognac")]
    [InlineData("rum")]
    [InlineData("gin")]
    [InlineData("vodka")]
    [InlineData("tequila-and-mezcal")]
    [InlineData("liqueur")]
    [InlineData("other")]
    public async Task Every_Spirit_Category_keeps_its_name(string category)
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var bottle = await Json(
            await Add(florian, cabinet, new { name = "Flasche", spiritCategory = category })
        );

        Assert.Equal(category, bottle.GetProperty("spiritCategory").GetString());
    }

    [Fact]
    public async Task A_Bottle_that_breaks_a_rule_is_a_bad_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        await AssertProblem(
            await Add(florian, cabinet, new { name = "Monkey 47" }),
            HttpStatusCode.BadRequest,
            "bottles.spirit-category-required"
        );
        await AssertProblem(
            await Add(florian, cabinet, new { name = " ", spiritCategory = "gin" }),
            HttpStatusCode.BadRequest,
            "bottles.name-required"
        );
        await AssertProblem(
            await Add(
                florian,
                cabinet,
                new
                {
                    name = "Monkey 47",
                    spiritCategory = "gin",
                    country = "XX",
                }
            ),
            HttpStatusCode.BadRequest,
            "bottles.country-unknown"
        );
    }

    [Fact]
    public async Task Another_Owners_Cabinet_and_Bottles_are_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Add(niko, cabinet, Metaxa),
            HttpStatusCode.NotFound,
            "bottles.cabinet-not-found"
        );
        await AssertProblem(
            await niko.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.cabinet-not-found"
        );
        await AssertProblem(
            await niko.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_reaches_Bottles()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();
        var cabinet = Guid.NewGuid();

        await AssertProblem(
            await stranger.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await Add(stranger, cabinet, Metaxa),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.GetAsync(Uri($"/api/bottles/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static Task<HttpResponseMessage> Add(HttpClient browser, Guid cabinet, object bottle) =>
        browser.PostAsJsonAsync(Uri($"/api/cabinets/{cabinet}/bottles"), bottle, Cancellation);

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

    private static async Task<HttpClient> SignedInInvitedOwner(
        AmberRowApp app,
        HttpClient sender,
        string username
    )
    {
        var invitation = await Json(
            await sender.PostAsync(Uri("/api/auth/invitations"), content: null, Cancellation)
        );
        var browser = app.CreateBrowser();
        (
            await browser.PostAsJsonAsync(
                Uri("/api/auth/register"),
                new
                {
                    username,
                    password = Password,
                    invitationToken = invitation.GetProperty("token").GetString(),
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
