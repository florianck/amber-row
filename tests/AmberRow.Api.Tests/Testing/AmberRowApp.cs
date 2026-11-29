namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class AmberRowApp(string connectionString) : WebApplicationFactory<Program>
{
    public const string BootstrapCode = "api-test-bootstrap-code";

    public string ConnectionString => connectionString;

    public CapturedLogs Logs { get; } = new();

    public HttpClient CreateBrowser() =>
        CreateClient(
            new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") }
        );

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:AmberRow", connectionString);
        builder.UseSetting("Auth:BootstrapCode", BootstrapCode);
        builder.ConfigureLogging(logging => logging.SetMinimumLevel(LogLevel.Trace));
        builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(Logs));
    }
}
