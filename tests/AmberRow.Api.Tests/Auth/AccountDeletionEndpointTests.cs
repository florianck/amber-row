namespace AmberRow.Api.Tests.Auth;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class AccountDeletionEndpointTests(PostgresServer postgres)
{
    private const string Password = "correct horse battery";

    [Fact]
    public async Task Deleting_the_account_with_the_typed_username_signs_the_Owner_out()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        using var deleted = await DeleteAccount(florian, "florian");

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.True(deleted.Headers.CacheControl?.NoStore);
        await AssertProblem(
            await florian.GetAsync(Uri("/api/auth/me"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await florian.PostAsJsonAsync(
                Uri("/api/auth/sign-in"),
                new { username = "florian", password = Password },
                Cancellation
            ),
            HttpStatusCode.Unauthorized,
            "auth.credentials-wrong"
        );
    }

    [Fact]
    public async Task A_deleted_Owners_session_on_another_device_is_signed_out_everywhere()
    {
        await using var app = await postgres.StartApp();
        using var phone = await SignedInFirstOwner(app);
        using var laptop = app.CreateBrowser();
        (
            await laptop.PostAsJsonAsync(
                Uri("/api/auth/sign-in"),
                new { username = "florian", password = Password },
                Cancellation
            )
        ).EnsureSuccessStatusCode();

        (await DeleteAccount(phone, "florian")).EnsureSuccessStatusCode();

        await AssertProblem(
            await laptop.PostAsync(Uri("/api/auth/invitations"), content: null, Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await laptop.GetAsync(Uri("/api/auth/invitations"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await laptop.GetAsync(Uri("/api/auth/invitations/received"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await laptop.DeleteAsync(Uri($"/api/auth/invitations/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await DeleteAccount(laptop, "florian"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await laptop.GetAsync(Uri("/api/auth/me"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task A_mistyped_username_is_a_bad_request_and_keeps_the_session()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await DeleteAccount(florian, "Florian"),
            HttpStatusCode.BadRequest,
            "auth.deletion-not-confirmed"
        );

        (await florian.GetAsync(Uri("/api/auth/me"), Cancellation)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_deletes_an_account()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await DeleteAccount(stranger, "florian"),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task An_Owner_sees_who_invited_them_until_that_account_is_deleted()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var invitation = await Json(
            await florian.PostAsync(Uri("/api/auth/invitations"), content: null, Cancellation)
        );
        using var niko = app.CreateBrowser();
        (
            await niko.PostAsJsonAsync(
                Uri("/api/auth/register"),
                new
                {
                    username = "niko",
                    password = Password,
                    invitationToken = invitation.GetProperty("token").GetString(),
                },
                Cancellation
            )
        ).EnsureSuccessStatusCode();

        var received = Assert.Single((await Received(niko)).EnumerateArray());
        Assert.Equal(
            invitation.GetProperty("id").GetString(),
            received.GetProperty("id").GetString()
        );
        Assert.Equal("florian", received.GetProperty("sender").GetString());

        (await DeleteAccount(florian, "florian")).EnsureSuccessStatusCode();

        var orphaned = Assert.Single((await Received(niko)).EnumerateArray());
        Assert.Equal(JsonValueKind.Null, orphaned.GetProperty("sender").ValueKind);
        await AssertProblem(
            await florian.GetAsync(Uri("/api/auth/invitations/received"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static Uri Uri(string path) => new(path, UriKind.Relative);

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

    private static Task<HttpResponseMessage> DeleteAccount(HttpClient browser, string username) =>
        browser.PostAsJsonAsync(Uri("/api/auth/account-deletion"), new { username }, Cancellation);

    private static async Task<JsonElement> Received(HttpClient browser) =>
        await Json(await browser.GetAsync(Uri("/api/auth/invitations/received"), Cancellation));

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
