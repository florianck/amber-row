namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

public sealed class ProductionApp(
    IEnumerable<KeyValuePair<string, string>> settings,
    Action<IServiceCollection> services
) : WebApplicationFactory<Program>
{
    public ProductionApp(Action<IServiceCollection> services)
        : this([], services) { }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        foreach (var (key, value) in settings)
        {
            builder.UseSetting(key, value);
        }
        builder.ConfigureServices(services);
    }
}
