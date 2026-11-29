namespace AmberRow.Application;

using Microsoft.Extensions.DependencyInjection;

public static class ApplicationServices
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<Status.Status>();
        return services;
    }
}
