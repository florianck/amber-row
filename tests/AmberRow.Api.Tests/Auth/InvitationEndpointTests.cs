namespace AmberRow.Api.Tests.Auth;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class InvitationEndpointTests(PostgresServer postgres)
{
    private const string Password = "correct horse battery";

    [Fact]
    public async Task A_friend_registers_with_an_Invitation_and_its_sender_sees_them_as_the_accepter()
    {
        await using var app = await postgres.StartApp(new FakeClock());
        using var florian = await SignedInFirstOwner(app);

        using var created = await Invite(florian);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var invitation = await Json(created);
        var token = invitation.GetProperty("token").GetString() ?? "";
        Assert.Matches("^[A-Za-z0-9_-]{22}$", token);

        using var friend = app.CreateBrowser();
        var registration = await Json(await Register(friend, "niko", invitationToken: token));
        Assert.Equal("niko", registration.GetProperty("owner").GetProperty("username").GetString());
        var me = await Json(await friend.GetAsync(Uri("/api/auth/me"), Cancellation));
        Assert.Equal("niko", me.GetProperty("username").GetString());

        var listed = Assert.Single((await Invitations(florian)).EnumerateArray());
        Assert.Equal(
            invitation.GetProperty("id").GetString(),
            listed.GetProperty("id").GetString()
        );
        Assert.Equal("accepted", listed.GetProperty("status").GetString());
        Assert.Equal("niko", listed.GetProperty("accepter").GetString());
        Assert.Equal(
            FakeClock.Start.AddDays(7),
            invitation.GetProperty("expiresAt").GetDateTimeOffset()
        );
        Assert.Equal(
            FakeClock.Start.AddDays(7),
            listed.GetProperty("expiresAt").GetDateTimeOffset()
        );
    }

    [Fact]
    public async Task An_open_Invitation_is_listed_without_its_token_or_an_accepter()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var token = (await Json(await Invite(florian))).GetProperty("token").GetString() ?? "";

        using var listing = await florian.GetAsync(Uri("/api/auth/invitations"), Cancellation);
        var body = await listing.Content.ReadAsStringAsync(Cancellation);

        Assert.True(listing.Headers.CacheControl?.NoStore);
        Assert.DoesNotContain(token, body, StringComparison.Ordinal);
        var listed = Assert.Single(JsonDocument.Parse(body).RootElement.EnumerateArray());
        Assert.Equal("open", listed.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, listed.GetProperty("accepter").ValueKind);
    }

    [Fact]
    public async Task Invitations_are_only_for_a_signed_in_Owner()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(await Invite(stranger), HttpStatusCode.Unauthorized, "auth.signed-out");
        await AssertProblem(
            await stranger.GetAsync(Uri("/api/auth/invitations"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
        await AssertProblem(
            await Withdraw(stranger, Guid.NewGuid()),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task A_fourth_open_Invitation_is_a_conflict()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        for (var sent = 0; sent < 3; sent++)
        {
            (await Invite(florian)).EnsureSuccessStatusCode();
        }

        await AssertProblem(
            await Invite(florian),
            HttpStatusCode.Conflict,
            "auth.invitation-limit-reached"
        );
    }

    [Fact]
    public async Task A_withdrawn_Invitation_leaves_the_list_and_registers_nobody()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var invitation = await Json(await Invite(florian));
        var id = invitation.GetProperty("id").GetGuid();

        using var withdrawn = await Withdraw(florian, id);

        Assert.Equal(HttpStatusCode.NoContent, withdrawn.StatusCode);
        Assert.Empty((await Invitations(florian)).EnumerateArray());
        await AssertProblem(
            await Register(
                app.CreateBrowser(),
                "niko",
                invitationToken: invitation.GetProperty("token").GetString()
            ),
            HttpStatusCode.Forbidden,
            "auth.invitation-withdrawn"
        );
        await AssertProblem(
            await Withdraw(florian, id),
            HttpStatusCode.Conflict,
            "auth.invitation-not-open"
        );
        await AssertProblem(
            await Withdraw(florian, Guid.NewGuid()),
            HttpStatusCode.NotFound,
            "auth.invitation-not-found"
        );
    }

    [Fact]
    public async Task An_expired_Invitation_registers_nobody()
    {
        var clock = new FakeClock();
        await using var app = await postgres.StartApp(clock);
        using var florian = await SignedInFirstOwner(app);
        var token = (await Json(await Invite(florian))).GetProperty("token").GetString();

        clock.Advance(TimeSpan.FromDays(7));

        await AssertProblem(
            await Register(app.CreateBrowser(), "niko", invitationToken: token),
            HttpStatusCode.Forbidden,
            "auth.invitation-expired"
        );
    }

    [Fact]
    public async Task A_used_unknown_or_missing_Invitation_registers_nobody()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var token = (await Json(await Invite(florian))).GetProperty("token").GetString();
        (
            await Register(app.CreateBrowser(), "niko", invitationToken: token)
        ).EnsureSuccessStatusCode();

        await AssertProblem(
            await Register(app.CreateBrowser(), "anna", invitationToken: token),
            HttpStatusCode.Forbidden,
            "auth.invitation-used"
        );
        await AssertProblem(
            await Register(app.CreateBrowser(), "anna", invitationToken: "made-up-token"),
            HttpStatusCode.Forbidden,
            "auth.invitation-unknown"
        );
        await AssertProblem(
            await Register(app.CreateBrowser(), "anna"),
            HttpStatusCode.Forbidden,
            "auth.bootstrap-closed"
        );
    }

    [Fact]
    public async Task A_taken_username_is_a_conflict()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var token = (await Json(await Invite(florian))).GetProperty("token").GetString();

        await AssertProblem(
            await Register(app.CreateBrowser(), "FLORIAN", invitationToken: token),
            HttpStatusCode.Conflict,
            "auth.username-taken"
        );
        Assert.Equal(
            "open",
            Assert
                .Single((await Invitations(florian)).EnumerateArray())
                .GetProperty("status")
                .GetString()
        );
    }

    [Fact]
    public async Task A_taken_username_with_an_unknown_Invitation_is_refused_for_the_Invitation()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);

        await AssertProblem(
            await Register(app.CreateBrowser(), "florian", invitationToken: "made-up-token"),
            HttpStatusCode.Forbidden,
            "auth.invitation-unknown"
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static async Task<HttpClient> SignedInFirstOwner(AmberRowApp app)
    {
        var browser = app.CreateBrowser();
        (
            await Register(browser, "florian", bootstrapCode: AmberRowApp.BootstrapCode)
        ).EnsureSuccessStatusCode();
        return browser;
    }

    private static Task<HttpResponseMessage> Register(
        HttpClient browser,
        string username,
        string? bootstrapCode = null,
        string? invitationToken = null
    ) =>
        browser.PostAsJsonAsync(
            Uri("/api/auth/register"),
            new
            {
                username,
                password = Password,
                bootstrapCode,
                invitationToken,
            },
            Cancellation
        );

    private static Task<HttpResponseMessage> Invite(HttpClient browser) =>
        browser.PostAsync(Uri("/api/auth/invitations"), content: null, Cancellation);

    private static Task<HttpResponseMessage> Withdraw(HttpClient browser, Guid invitation) =>
        browser.DeleteAsync(Uri($"/api/auth/invitations/{invitation}"), Cancellation);

    private static async Task<JsonElement> Invitations(HttpClient browser) =>
        await Json(await browser.GetAsync(Uri("/api/auth/invitations"), Cancellation));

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
