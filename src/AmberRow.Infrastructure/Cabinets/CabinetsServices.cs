namespace AmberRow.Infrastructure.Cabinets;

using AmberRow.Application.Cabinets;
using AmberRow.Domain.Cabinets;
using Microsoft.Extensions.DependencyInjection;

internal static class CabinetsServices
{
    public static IServiceCollection AddCabinetsInfrastructure(this IServiceCollection services) =>
        services
            .AddScoped<ICabinetRepository, CabinetRepository>()
            .AddScoped<ICabinetReader, CabinetReader>();
}
