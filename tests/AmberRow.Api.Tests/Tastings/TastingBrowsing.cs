namespace AmberRow.Api.Tests.Tastings;

using System.Net.Http.Json;
using System.Text.Json;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

internal static class TastingBrowsing
{
    public static async Task<Guid> AddWhisky(
        HttpClient browser,
        Guid cabinet,
        string name,
        decimal alcoholByVolume = 43m
    ) =>
        (
            await Json(
                await Add(
                    browser,
                    cabinet,
                    new
                    {
                        name,
                        spiritCategory = "whisky",
                        alcoholByVolume,
                    }
                )
            )
        )
            .GetProperty("id")
            .GetGuid();

    public static Task<HttpResponseMessage> LineUp(
        HttpClient browser,
        Guid cabinet,
        object tasting
    ) => browser.PostAsJsonAsync(Uri($"/api/cabinets/{cabinet}/tastings"), tasting, Cancellation);

    public static async Task<JsonElement> LineUp(
        HttpClient browser,
        Guid cabinet,
        string title,
        params Guid[] bottleIds
    ) =>
        await Json(
            await LineUp(
                browser,
                cabinet,
                new
                {
                    title,
                    tasters = 4,
                    bottleIds,
                }
            )
        );

    public static async Task<JsonElement[]> ListedTastings(HttpClient browser, Guid cabinet) =>
        [
            .. (
                await Json(
                    await browser.GetAsync(Uri($"/api/cabinets/{cabinet}/tastings"), Cancellation)
                )
            ).EnumerateArray(),
        ];

    public static Task<HttpResponseMessage> Read(HttpClient browser, Guid tasting) =>
        browser.GetAsync(Uri($"/api/tastings/{tasting}"), Cancellation);

    public static Task<HttpResponseMessage> SetLineUp(
        HttpClient browser,
        Guid tasting,
        params object?[] drams
    ) =>
        browser.PutAsJsonAsync(
            Uri($"/api/tastings/{tasting}/line-up"),
            new { drams },
            Cancellation
        );

    public static Task<HttpResponseMessage> Complete(
        HttpClient browser,
        Guid tasting,
        Guid? favouriteDramId = null
    ) =>
        browser.PutAsJsonAsync(
            Uri($"/api/tastings/{tasting}/completion"),
            new { favouriteDramId },
            Cancellation
        );

    public static Task<HttpResponseMessage> Discard(HttpClient browser, Guid tasting) =>
        browser.DeleteAsync(Uri($"/api/tastings/{tasting}"), Cancellation);

    public static async Task Join(HttpClient member, HttpClient joiner, Guid cabinet)
    {
        var invitation = await Json(
            await member.PostAsync(
                Uri($"/api/auth/invitations?cabinetId={cabinet}"),
                content: null,
                Cancellation
            )
        );
        (
            await joiner.PostAsJsonAsync(
                Uri("/api/auth/invitations/acceptance"),
                new { invitationToken = invitation.GetProperty("token").GetString() },
                Cancellation
            )
        ).EnsureSuccessStatusCode();
    }
}
