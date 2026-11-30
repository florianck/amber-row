namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

public sealed class ProductionApp(
    string connectionString,
    IEnumerable<KeyValuePair<string, string>> settings,
    Action<IServiceCollection> services
) : WebApplicationFactory<Program>
{
    // Every app has a database of its own, so its pooled connections would only sit idle and use up the server's connection limit.
    // The app adds settings to the connection string, so its pool cannot be named from here.
    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.UseSetting("ConnectionStrings:AmberRow", connectionString);
        foreach (var (key, value) in settings)
        {
            builder.UseSetting(key, value);
        }
        builder.ConfigureServices(services);
    }
}
