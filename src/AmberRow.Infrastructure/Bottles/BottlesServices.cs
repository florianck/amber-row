namespace AmberRow.Infrastructure.Bottles;

using AmberRow.Application.Bottles;
using AmberRow.Domain.Bottles;
using Microsoft.Extensions.DependencyInjection;

internal static class BottlesServices
{
    public static IServiceCollection AddBottlesInfrastructure(this IServiceCollection services) =>
        services
            .AddScoped<IBottleRepository, BottleRepository>()
            .AddScoped<IBottleReader, BottleReader>();
}
