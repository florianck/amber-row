namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Domain.Tastings;
using Microsoft.Extensions.DependencyInjection;

internal static class TastingsServices
{
    public static IServiceCollection AddTastingsInfrastructure(this IServiceCollection services) =>
        services.AddScoped<
            ITastingAllowanceAndBudgetRepository,
            TastingAllowanceAndBudgetRepository
        >();
}
