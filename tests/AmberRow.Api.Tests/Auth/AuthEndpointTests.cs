namespace AmberRow.Api.Tests.Auth;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using Npgsql;

public sealed class AuthEndpointTests(PostgresServer postgres)
{
    private const string Password = "correct horse battery";

    [Fact]
    public async Task Registering_with_the_bootstrap_code_signs_the_new_Owner_in()
    {
        await using var app = await postgres.StartApp();
        using var browser = app.CreateBrowser();

        var registration = await Json(await Register(browser, "florian"));

        Assert.Equal(
            "florian",
            registration.GetProperty("owner").GetProperty("username").GetString()
        );
        Assert.Matches(
            "^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$",
            registration.GetProperty("recoveryCode").GetString()
        );
        var me = await Json(await browser.GetAsync(Uri("/api/auth/me"), Cancellation));
        Assert.Equal(registration.GetProperty("owner").ToString(), me.ToString());
    }

    [Fact]
    public async Task No_cache_keeps_the_registration_and_its_recovery_code()
    {
        await using var app = await postgres.StartApp();
        using var browser = app.CreateBrowser();

        using var response = await Register(browser, "florian");

        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task A_refused_registration_is_a_problem_naming_its_error()
    {
        await using var app = await postgres.StartApp();
        using var browser = app.CreateBrowser();

        await AssertProblem(
            await Register(browser, "florian", bootstrapCode: "guessed"),
            HttpStatusCode.Forbidden,
            "auth.bootstrap-code-wrong"
        );
        await AssertProblem(
            await Register(browser, "fl"),
            HttpStatusCode.BadRequest,
            "auth.username-invalid"
        );
        (await Register(browser, "florian")).EnsureSuccessStatusCode();
        await AssertProblem(
            await Register(app.CreateBrowser(), "niko"),
            HttpStatusCode.Forbidden,
            "auth.bootstrap-closed"
        );
    }

    [Fact]
    public async Task Signing_in_sets_a_session_cookie_scripts_and_other_sites_cannot_use()
    {
        await using var app = await postgres.StartApp();
        (await Register(app.CreateBrowser(), "florian")).EnsureSuccessStatusCode();
        using var browser = app.CreateBrowser();

        using var response = await SignIn(browser, "florian", Password);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("expires=", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(
            HttpStatusCode.OK,
            (await browser.GetAsync(Uri("/api/auth/me"), Cancellation)).StatusCode
        );
    }

    [Fact]
    public async Task A_wrong_password_is_a_problem_and_signs_nobody_in()
    {
        await using var app = await postgres.StartApp();
        (await Register(app.CreateBrowser(), "florian")).EnsureSuccessStatusCode();
        using var browser = app.CreateBrowser();

        using var response = await SignIn(browser, "florian", "wrong password!");

        await AssertProblem(response, HttpStatusCode.Unauthorized, "auth.credentials-wrong");
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Without_a_session_me_is_an_unauthorized_problem()
    {
        await using var app = await postgres.StartApp();

        await AssertProblem(
            await app.CreateBrowser().GetAsync(Uri("/api/auth/me"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    [Fact]
    public async Task Signing_out_ends_the_session()
    {
        await using var app = await postgres.StartApp();
        using var browser = app.CreateBrowser();
        (await Register(browser, "florian")).EnsureSuccessStatusCode();

        using var signedOut = await browser.PostAsync(
            Uri("/api/auth/sign-out"),
            content: null,
            Cancellation
        );

        Assert.Equal(HttpStatusCode.NoContent, signedOut.StatusCode);
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await browser.GetAsync(Uri("/api/auth/me"), Cancellation)).StatusCode
        );
    }

    [Fact]
    public async Task A_session_survives_a_restart_because_its_keys_are_kept_in_the_database()
    {
        string session;
        var connectionString = await postgres.CreateMigratedDatabase();
        await using (var app = new AmberRowApp(connectionString))
        {
            (await Register(app.CreateBrowser(), "florian")).EnsureSuccessStatusCode();
            session = SessionCookie(await SignIn(app.CreateBrowser(), "florian", Password));
        }

        await using var restarted = new AmberRowApp(connectionString);
        using var request = new HttpRequestMessage(HttpMethod.Get, Uri("/api/auth/me"));
        request.Headers.Add("Cookie", session);

        using var me = await restarted.CreateBrowser().SendAsync(request, Cancellation);

        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.True(await DataProtectionKeysIn(connectionString) > 0);
    }

    [Fact]
    public async Task A_password_reset_with_the_recovery_code_answers_a_new_one_no_cache_keeps()
    {
        await using var app = await postgres.StartApp();
        var recoveryCode = await RecoveryCodeOf(await Register(app.CreateBrowser(), "florian"));
        using var browser = app.CreateBrowser();

        using var reset = await ResetPassword(
            browser,
            "florian",
            recoveryCode,
            "a brand new password"
        );

        var newCode = (await Json(reset)).GetProperty("recoveryCode").GetString();
        Assert.Matches("^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$", newCode);
        Assert.NotEqual(recoveryCode, newCode, StringComparer.Ordinal);
        Assert.True(reset.Headers.CacheControl?.NoStore);
        Assert.False(reset.Headers.Contains("Set-Cookie"));
        Assert.Equal(
            HttpStatusCode.NoContent,
            (await SignIn(browser, "florian", "a brand new password")).StatusCode
        );
    }

    [Fact]
    public async Task A_refused_password_reset_is_a_problem_naming_its_error()
    {
        await using var app = await postgres.StartApp();
        var recoveryCode = await RecoveryCodeOf(await Register(app.CreateBrowser(), "florian"));
        using var browser = app.CreateBrowser();

        await AssertProblem(
            await ResetPassword(browser, "florian", "7KQ2M-X9D4P-HT3VW-R8N6B", Password),
            HttpStatusCode.Unauthorized,
            "auth.recovery-code-wrong"
        );
        await AssertProblem(
            await ResetPassword(browser, "niko", recoveryCode, Password),
            HttpStatusCode.Unauthorized,
            "auth.recovery-code-wrong"
        );
        await AssertProblem(
            await ResetPassword(browser, "florian", recoveryCode, "too short"),
            HttpStatusCode.BadRequest,
            "auth.password-too-short"
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static Uri Uri(string path) => new(path, UriKind.Relative);

    private static Task<HttpResponseMessage> Register(
        HttpClient browser,
        string username,
        string password = Password,
        string bootstrapCode = AmberRowApp.BootstrapCode
    ) =>
        browser.PostAsJsonAsync(
            Uri("/api/auth/register"),
            new
            {
                username,
                password,
                bootstrapCode,
            },
            Cancellation
        );

    private static Task<HttpResponseMessage> SignIn(
        HttpClient browser,
        string username,
        string password
    ) =>
        browser.PostAsJsonAsync(Uri("/api/auth/sign-in"), new { username, password }, Cancellation);

    private static Task<HttpResponseMessage> ResetPassword(
        HttpClient browser,
        string username,
        string recoveryCode,
        string newPassword
    ) =>
        browser.PostAsJsonAsync(
            Uri("/api/auth/password-reset"),
            new
            {
                username,
                recoveryCode,
                newPassword,
            },
            Cancellation
        );

    private static async Task<string> RecoveryCodeOf(HttpResponseMessage registration) =>
        (await Json(registration)).GetProperty("recoveryCode").GetString()
        ?? throw new InvalidOperationException("A registration answers a recovery code.");

    private static string SessionCookie(HttpResponseMessage signedIn) =>
        Assert.Single(signedIn.Headers.GetValues("Set-Cookie")).Split(';')[0];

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
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
    }

    private static async Task<long> DataProtectionKeysIn(string connectionString)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(Cancellation);
        await using var count = new NpgsqlCommand(
            "SELECT count(*) FROM data_protection_keys",
            connection
        );
        return (long)(await count.ExecuteScalarAsync(Cancellation) ?? 0L);
    }
}
