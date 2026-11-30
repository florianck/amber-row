namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public static class BottleBrowsing
{
    public const string Password = "correct horse battery";

    public static readonly object Metaxa = new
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

    public static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public static Uri Uri(string path) => new(path, UriKind.Relative);

    public static Task<HttpResponseMessage> Add(HttpClient browser, Guid cabinet, object bottle) =>
        browser.PostAsJsonAsync(Uri($"/api/cabinets/{cabinet}/bottles"), bottle, Cancellation);

    public static Task<HttpResponseMessage> Edit(HttpClient browser, Guid bottle, object changes) =>
        browser.PatchAsJsonAsync(Uri($"/api/bottles/{bottle}"), changes, Cancellation);

    public static async Task<Guid> CreateCabinet(HttpClient browser) =>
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

    public static async Task<HttpClient> SignedInFirstOwner(AmberRowApp app)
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

    public static async Task<HttpClient> SignedInInvitedOwner(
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

    public static async Task<JsonElement> Json(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>(Cancellation);
    }

    public static async Task AssertProblem(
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
