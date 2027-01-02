namespace AmberRow.Infrastructure.Autofill;

using AmberRow.Application.Autofill;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Claude;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

internal static class AutofillServices
{
    public static IServiceCollection AddAutofillInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration
    )
    {
        var anthropic = configuration.GetSection(AnthropicOptions.Section).Get<AnthropicOptions>()
            ?? new();
        services.AddScoped<IAllowanceAndBudgetRepository, AllowanceAndBudgetRepository>();
        services.AddScoped<
            ILookupAllowanceAndBudgetRepository,
            LookupAllowanceAndBudgetRepository
        >();
        services.AddSingleton(anthropic);
        services.AddHttpClient<ILabelReader, ClaudeLabelReader>(client =>
        {
            client.BaseAddress = anthropic.BaseUrl;
            client.Timeout = Timeout.InfiniteTimeSpan;
        });
        services.AddHttpClient<IBottleLookup, ClaudeBottleLookup>(client =>
        {
            client.BaseAddress = anthropic.BaseUrl;
            client.Timeout = Timeout.InfiniteTimeSpan;
        });
        return services;
    }
}
