namespace AmberRow.Api.Tests.Crawlers;

using System.Net;
using AmberRow.Api.Tests.Testing;

public sealed class CrawlerExclusionTests(PostgresServer postgres)
{
    [Theory]
    [InlineData("/robots.txt")]
    [InlineData("/api/does-not-exist")]
    [InlineData("/cabinets")]
    public async Task Every_response_asks_search_engines_not_to_index_it(string path)
    {
        await using var app = await postgres.StartApp();
        using var client = app.CreateClient();

        using var response = await client.GetAsync(
            new Uri(path, UriKind.Relative),
            TestContext.Current.CancellationToken
        );

        Assert.Equal("noindex", Assert.Single(response.Headers.GetValues("X-Robots-Tag")));
    }

    [Fact]
    public async Task Robots_txt_disallows_every_crawler_everywhere()
    {
        await using var app = await postgres.StartApp();
        using var client = app.CreateClient();

        using var response = await client.GetAsync(
            new Uri("/robots.txt", UriKind.Relative),
            TestContext.Current.CancellationToken
        );

        response.EnsureSuccessStatusCode();
        Assert.Equal("text/plain", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal("User-agent: *\nDisallow: /\n", body);
    }

    [Fact]
    public async Task An_unknown_api_path_is_not_found_instead_of_the_app_shell()
    {
        await using var app = await postgres.StartApp();
        using var client = app.CreateClient();

        using var response = await client.GetAsync(
            new Uri("/api/does-not-exist", UriKind.Relative),
            TestContext.Current.CancellationToken
        );

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
