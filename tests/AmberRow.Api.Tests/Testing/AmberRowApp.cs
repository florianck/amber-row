namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

public sealed class AmberRowApp(string connectionString) : WebApplicationFactory<Program>
{
    public const string BootstrapCode = "api-test-bootstrap-code";

    public string ConnectionString => connectionString;

    public string? WebRoot { get; init; }

    public HttpClient CreateBrowser() =>
        CreateClient(
            new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") }
        );

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:AmberRow", connectionString);
        builder.UseSetting("Auth:BootstrapCode", BootstrapCode);
        if (WebRoot is not null)
        {
            builder.UseSetting(WebHostDefaults.WebRootKey, WebRoot);
        }
    }
}
