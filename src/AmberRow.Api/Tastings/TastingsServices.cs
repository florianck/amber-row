namespace AmberRow.Api.Tastings;

using AmberRow.Domain.Tastings;

internal static class TastingsServices
{
    public static IServiceCollection AddTastings(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services.AddSingleton(
            new TastingLimits(
                configuration.GetValue("Tastings:Allowance", TastingLimits.DefaultAllowance),
                configuration.GetValue("Tastings:Budget", TastingLimits.DefaultBudget)
            )
        );
}
