namespace AmberRow.Application;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

public static class ApplicationServices
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<Auth.Auth>();
        services.AddScoped<Status.Status>();
        services.AddScoped<ErrorReporting.ErrorReporting>();
        return services;
    }
}
