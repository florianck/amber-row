namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal static class AutofillServices
{
    public static IServiceCollection AddAutofill(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services
            .AddSingleton(
                new AutofillLimits(
                    configuration.GetValue("Autofill:Allowance", AutofillLimits.DefaultAllowance),
                    configuration.GetValue("Autofill:Budget", AutofillLimits.DefaultBudget)
                )
            )
            .AddSingleton(
                new LookupLimits(
                    configuration.GetValue(
                        "Autofill:LookupAllowance",
                        LookupLimits.DefaultAllowance
                    ),
                    configuration.GetValue("Autofill:LookupBudget", LookupLimits.DefaultBudget)
                )
            )
            .AddSingleton(
                new LookupHeartbeat(
                    configuration.GetValue("Autofill:LookupHeartbeat", LookupHeartbeat.Default)
                )
            );
}
