namespace AmberRow.Api.Tests.Tastings;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class TastingsEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task The_remaining_Tasting_Allowance_of_the_month_is_10_without_settings()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);

        Assert.Equal("""{"remaining":10,"total":10,"month":"2026-11"}""", await Allowance(florian));
    }

    [Fact]
    public async Task The_Tasting_Allowance_is_a_setting_of_its_own()
    {
        await using var app = await StartApp(
            new("Tastings:Allowance", "4"),
            new("Autofill:Allowance", "2")
        );
        using var florian = await SignedInFirstOwner(app);

        Assert.Equal("""{"remaining":4,"total":4,"month":"2026-11"}""", await Allowance(florian));
    }

    [Fact]
    public async Task The_Tasting_Allowance_is_only_for_a_signed_in_Owner()
    {
        await using var app = await StartApp();
        using var stranger = app.CreateBrowser();

        using var response = await stranger.GetAsync(AllowanceAddress, Cancellation);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
        Assert.Equal("auth.signed-out", problem.GetProperty("code").GetString());
    }

    private static Uri AllowanceAddress => new("/api/tastings/allowance", UriKind.Relative);

    private static Task<string> Allowance(HttpClient browser) =>
        browser.GetStringAsync(AllowanceAddress, Cancellation);

    private async Task<AmberRowApp> StartApp(params KeyValuePair<string, string>[] settings) =>
        new(await postgres.CreateMigratedDatabase(), new FakeClock(), photoStore)
        {
            Settings = [.. settings],
        };

    private static async Task<HttpClient> SignedInFirstOwner(AmberRowApp app)
    {
        var browser = app.CreateBrowser();
        using var registered = await browser.PostAsJsonAsync(
            new Uri("/api/auth/register", UriKind.Relative),
            new
            {
                username = "florian",
                password = "correct horse battery",
                bootstrapCode = AmberRowApp.BootstrapCode,
            },
            Cancellation
        );
        registered.EnsureSuccessStatusCode();
        return browser;
    }
}
