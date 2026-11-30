namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal static class AutofillServices
{
    public static IServiceCollection AddAutofill(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services.AddSingleton(
            new AutofillSettings(
                configuration.GetValue("Autofill:Allowance", AutofillSettings.DefaultAllowance),
                configuration.GetValue("Autofill:Budget", AutofillSettings.DefaultBudget)
            )
        );
}
