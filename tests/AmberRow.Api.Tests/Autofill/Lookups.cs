namespace AmberRow.Api.Tests.Autofill;

using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using AmberRow.Application.Autofill;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

internal static class Lookups
{
    public static async Task<AmberRowApp> StartApp(
        this PostgresServer postgres,
        IBottleLookup? lookup,
        params (string Setting, string Value)[] settings
    ) =>
        new(await postgres.CreateMigratedDatabase(), new FakeClock())
        {
            Lookup = lookup,
            Settings =
            [
                .. settings.Select(one => new KeyValuePair<string, string>(one.Setting, one.Value)),
            ],
        };

    public static async Task<HttpResponseMessage> LookUp(
        HttpClient browser,
        object? facts = null,
        CancellationToken? cancellationToken = null
    )
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Uri("/api/autofill/lookup"))
        {
            Content = JsonContent.Create(facts ?? new { name = "Metaxa 12 Sterne" }),
        };
        return await browser.SendAsync(
            request,
            HttpCompletionOption.ResponseHeadersRead,
            cancellationToken ?? Cancellation
        );
    }

    public static async Task<StreamReader> LinesOf(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return new(await response.Content.ReadAsStreamAsync(Cancellation));
    }

    public static async Task<string> NextLine(StreamReader lines) =>
        await lines.ReadLineAsync(Cancellation).AsTask().WaitAsync(TimeSpan.FromSeconds(30))
        ?? throw new InvalidOperationException("The stream ended.");

    public static async Task<IReadOnlyList<JsonElement>> AllLines(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadAsStringAsync(Cancellation);
        return
        [
            .. body.Split('\n', StringSplitOptions.RemoveEmptyEntries)
                .Select(line => JsonSerializer.Deserialize<JsonElement>(line)),
        ];
    }

    public static async Task<string?> LastStep(HttpClient browser, object? facts = null)
    {
        using var answered = await LookUp(browser, facts);
        return (await AllLines(answered))[^1].GetProperty("step").GetString();
    }

    public static async Task<int> LookupsLeft(HttpClient browser) =>
        (await Json(await browser.GetAsync(Uri("/api/autofill/allowance"), Cancellation)))
            .GetProperty("lookups")
            .GetProperty("remaining")
            .GetInt32();
}
