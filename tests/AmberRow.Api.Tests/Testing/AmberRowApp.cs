namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

public sealed class AmberRowApp(
    string connectionString,
    TimeProvider? clock = null,
    PhotoStoreServer? photoStore = null
) : WebApplicationFactory<Program>
{
    public const string BootstrapCode = "api-test-bootstrap-code";

    public const string PublicBaseUrl = "https://menu.amber-row.test";

    public string ConnectionString => connectionString;

    public string? WebRoot { get; init; }

    public IEnumerable<KeyValuePair<string, string>> Settings { get; init; } = [];

    public HttpClient CreateBrowser() =>
        CreateClient(
            new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") }
        );

    // Every app has a database of its own, so its pooled connections would only sit idle and use up the server's connection limit.
    // The app adds settings to the connection string, so its pool cannot be named from here.
    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:AmberRow", connectionString);
        builder.UseSetting("Auth:BootstrapCode", BootstrapCode);
        builder.UseSetting("PublicBaseUrl", PublicBaseUrl);
        foreach (var (key, value) in (photoStore?.Settings ?? []).Concat(Settings))
        {
            builder.UseSetting(key, value);
        }

        if (clock is not null)
        {
            builder.ConfigureTestServices(services => services.AddSingleton(clock));
        }

        if (WebRoot is not null)
        {
            builder.UseSetting(WebHostDefaults.WebRootKey, WebRoot);
        }
    }
}
