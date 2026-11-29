namespace AmberRow.Api.Auth;

using AmberRow.Domain.Auth;

internal static class AuthServices
{
    public static IServiceCollection AddAuth(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services
            .AddSingleton(new BootstrapCode(configuration["Auth:BootstrapCode"]))
            .AddOwnerSessions();
}
