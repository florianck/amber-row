namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.DependencyInjection;

internal static class TastingsServices
{
    public static IServiceCollection AddTastingsInfrastructure(this IServiceCollection services)
    {
        services.AddScoped<ITastingRepository, TastingRepository>();
        services.AddScoped<IBottleOnOfferReader, BottleOnOfferReader>();
        services.AddScoped<
            ITastingAllowanceAndBudgetRepository,
            TastingAllowanceAndBudgetRepository
        >();
        services.AddHttpClient<ITastingAdvisor, ClaudeTastingAdvisor>(
            (provider, client) =>
            {
                var anthropic = provider.GetRequiredService<AnthropicOptions>();
                client.BaseAddress = anthropic.BaseUrl;
                client.Timeout = Timeout.InfiniteTimeSpan;
            }
        );
        return services;
    }
}
