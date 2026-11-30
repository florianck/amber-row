namespace AmberRow.Api.Tests.Cabinets;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class CabinetEndpointTests(PostgresServer postgres)
{
    private const string Password = "correct horse battery";

    [Fact]
    public async Task An_Owner_creates_a_Cabinet_and_finds_it_listed_and_by_its_id()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var created = await Create(florian, "Zuhause");

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var cabinet = await created.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
        var id = cabinet.GetProperty("id").GetGuid();
        Assert.Equal("Zuhause", cabinet.GetProperty("name").GetString());
        Assert.Equal(Uri($"/api/cabinets/{id}"), created.Headers.Location);
        var listed = Assert.Single(
            (
                await Json(await florian.GetAsync(Uri("/api/cabinets"), Cancellation))
            ).EnumerateArray()
        );
        Assert.Equal(id, listed.GetProperty("id").GetGuid());
        var found = await Json(await florian.GetAsync(Uri($"/api/cabinets/{id}"), Cancellation));
        Assert.Equal("Zuhause", found.GetProperty("name").GetString());
    }

    [Fact]
    public async Task A_new_Owner_has_no_Cabinet()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        Assert.Empty(
            (
                await Json(await florian.GetAsync(Uri("/api/cabinets"), Cancellation))
            ).EnumerateArray()
        );
    }

    [Fact]
    public async Task A_Cabinet_without_a_name_is_a_bad_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await Create(florian, "  "),
            HttpStatusCode.BadRequest,
            "cabinets.name-required"
        );
        await AssertProblem(
            await Create(florian, new string('x', 41)),
            HttpStatusCode.BadRequest,
            "cabinets.name-too-long"
        );
    }

    [Fact]
    public async Task Another_Owners_Cabinet_is_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var florians = (await Json(await Create(florian, "Zuhause"))).GetProperty("id").GetGuid();

        await AssertProblem(
            await niko.GetAsync(Uri($"/api/cabinets/{florians}"), Cancellation),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
        Assert.Empty(
            (await Json(await niko.GetAsync(Uri("/api/cabinets"), Cancellation))).EnumerateArray()
        );
    }

    [Fact]
    public async Task An_unknown_Cabinet_is_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await florian.GetAsync(Uri($"/api/cabinets/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
    }

    [Fact]
    public async Task An_Owner_renames_a_Cabinet()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var id = (await Json(await Create(florian, "Büro"))).GetProperty("id").GetGuid();

        var renamed = await Json(await Rename(florian, id, "Werkstatt"));

        Assert.Equal(id, renamed.GetProperty("id").GetGuid());
        Assert.Equal("Werkstatt", renamed.GetProperty("name").GetString());
        var found = await Json(await florian.GetAsync(Uri($"/api/cabinets/{id}"), Cancellation));
        Assert.Equal("Werkstatt", found.GetProperty("name").GetString());
    }

    [Fact]
    public async Task A_rename_without_a_valid_name_is_a_bad_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var id = (await Json(await Create(florian, "Büro"))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Rename(florian, id, " "),
            HttpStatusCode.BadRequest,
            "cabinets.name-required"
        );
        await AssertProblem(
            await Rename(florian, id, new string('x', 41)),
            HttpStatusCode.BadRequest,
            "cabinets.name-too-long"
        );
    }

    [Fact]
    public async Task Another_Owners_Cabinet_cannot_be_renamed()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var florians = (await Json(await Create(florian, "Zuhause"))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Rename(niko, florians, "Meins"),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
    }

    [Fact]
    public async Task An_Owner_deletes_a_Cabinet_with_its_Bottles()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var id = (await Json(await Create(florian, "Zuhause"))).GetProperty("id").GetGuid();
        var bottle = (
            await Json(
                await florian.PostAsJsonAsync(
                    Uri($"/api/cabinets/{id}/bottles"),
                    new { name = "Metaxa 12 Stars", spiritCategory = "brandy-and-cognac" },
                    Cancellation
                )
            )
        )
            .GetProperty("id")
            .GetGuid();

        using var deleted = await florian.DeleteAsync(Uri($"/api/cabinets/{id}"), Cancellation);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        await AssertProblem(
            await florian.GetAsync(Uri($"/api/cabinets/{id}"), Cancellation),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
        await AssertProblem(
            await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
    }

    [Fact]
    public async Task Another_Owners_Cabinet_cannot_be_deleted()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var florians = (await Json(await Create(florian, "Zuhause"))).GetProperty("id").GetGuid();

        await AssertProblem(
            await niko.DeleteAsync(Uri($"/api/cabinets/{florians}"), Cancellation),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
        Assert.Equal(
            HttpStatusCode.OK,
            (await florian.GetAsync(Uri($"/api/cabinets/{florians}"), Cancellation)).StatusCode
        );
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_reaches_Cabinets()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await stranger.GetAsync(Uri("/api/cabinets"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await Create(stranger, "Zuhause"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.GetAsync(Uri($"/api/cabinets/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await Rename(stranger, Guid.NewGuid(), "Zuhause"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await stranger.DeleteAsync(Uri($"/api/cabinets/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static Task<HttpResponseMessage> Create(HttpClient browser, string name) =>
        browser.PostAsJsonAsync(Uri("/api/cabinets"), new { name }, Cancellation);

    private static Task<HttpResponseMessage> Rename(HttpClient browser, Guid id, string name) =>
        browser.PatchAsJsonAsync(Uri($"/api/cabinets/{id}"), new { name }, Cancellation);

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
