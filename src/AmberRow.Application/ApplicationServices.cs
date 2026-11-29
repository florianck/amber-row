namespace AmberRow.Application;

using Microsoft.Extensions.DependencyInjection;

public static class ApplicationServices
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<Auth.Auth>();
        services.AddScoped<Status.Status>();
        services.AddScoped<ErrorReporting.ErrorReporting>();
        return services;
    }
}
