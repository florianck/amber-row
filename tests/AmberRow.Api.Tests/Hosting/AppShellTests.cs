namespace AmberRow.Api.Tests.Hosting;

using System.Net;
using AmberRow.Api.Tests.Testing;

public sealed class AppShellTests(PostgresServer postgres) : IDisposable
{
    private readonly DirectoryInfo webRoot = Directory.CreateTempSubdirectory(
        "amber-row-web-root-"
    );

    [Theory]
    [InlineData("/sw.js")]
    [InlineData("/index.html")]
    [InlineData("/manifest.webmanifest")]
    [InlineData("/cabinets")]
    public async Task A_file_whose_url_stays_the_same_across_builds_is_never_answered_not_modified(
        string path
    )
    {
        await using var app = await StartAppServing("sw.js", "index.html", "manifest.webmanifest");
        using var client = app.CreateClient();
        using var first = await Get(client, path);

        using var conditional = new HttpRequestMessage(HttpMethod.Get, path);
        conditional.Headers.IfModifiedSince = DateTimeOffset.UnixEpoch.AddYears(200);
        if (first.Headers.ETag is { } etag)
        {
            conditional.Headers.IfNoneMatch.Add(etag);
        }
        using var revalidated = await client.SendAsync(
            conditional,
            TestContext.Current.CancellationToken
        );

        Assert.Equal(HttpStatusCode.OK, revalidated.StatusCode);
        Assert.Null(revalidated.Headers.ETag);
        Assert.Null(revalidated.Content.Headers.LastModified);
        Assert.True(revalidated.Headers.CacheControl?.NoCache);
    }

    [Fact]
    public async Task A_fingerprinted_asset_is_cacheable_for_a_year()
    {
        await using var app = await StartAppServing("assets/index-Ab12Cd34.js");
        using var client = app.CreateClient();

        using var response = await Get(client, "/assets/index-Ab12Cd34.js");

        Assert.Equal(
            "public, max-age=31536000, immutable",
            response.Headers.NonValidated["Cache-Control"].ToString()
        );
    }

    [Theory]
    [InlineData("/assets/index-Gone1234.js", HttpStatusCode.NotFound)]
    [InlineData("/assets/gone", HttpStatusCode.OK)]
    public async Task A_url_under_assets_without_a_file_is_not_cacheable(
        string path,
        HttpStatusCode answer
    )
    {
        await using var app = await StartAppServing("index.html", "assets/index-Ab12Cd34.js");
        using var client = app.CreateClient();

        using var response = await client.GetAsync(
            new Uri(path, UriKind.Relative),
            TestContext.Current.CancellationToken
        );

        Assert.Equal(answer, response.StatusCode);
        Assert.Null(response.Headers.CacheControl);
    }

    [Fact]
    public async Task A_fingerprinted_asset_is_still_answered_not_modified()
    {
        await using var app = await StartAppServing("assets/index-Ab12Cd34.js");
        using var client = app.CreateClient();
        using var first = await Get(client, "/assets/index-Ab12Cd34.js");

        using var conditional = new HttpRequestMessage(HttpMethod.Get, "/assets/index-Ab12Cd34.js");
        conditional.Headers.IfNoneMatch.Add(
            first.Headers.ETag ?? throw new InvalidOperationException("The asset has no ETag.")
        );
        using var revalidated = await client.SendAsync(
            conditional,
            TestContext.Current.CancellationToken
        );

        Assert.Equal(HttpStatusCode.NotModified, revalidated.StatusCode);
    }

    public void Dispose() => webRoot.Delete(recursive: true);

    private async Task<AmberRowApp> StartAppServing(params string[] files)
    {
        foreach (var file in files)
        {
            var path = Path.Combine(webRoot.FullName, file);
            Directory.CreateDirectory(Path.GetDirectoryName(path) ?? webRoot.FullName);
            await File.WriteAllTextAsync(
                path,
                $"contents of {file}",
                TestContext.Current.CancellationToken
            );
        }
        return new AmberRowApp(await postgres.CreateMigratedDatabase())
        {
            WebRoot = webRoot.FullName,
        };
    }

    private static async Task<HttpResponseMessage> Get(HttpClient client, string path)
    {
        var response = await client.GetAsync(
            new Uri(path, UriKind.Relative),
            TestContext.Current.CancellationToken
        );
        response.EnsureSuccessStatusCode();
        return response;
    }
}
