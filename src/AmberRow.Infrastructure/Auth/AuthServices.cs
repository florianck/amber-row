namespace AmberRow.Infrastructure.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain.Auth;
using AmberRow.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.DependencyInjection;

internal static class AuthServices
{
    public static IServiceCollection AddAuthInfrastructure(this IServiceCollection services)
    {
        services
            .AddIdentityCore<OwnerAccount>(options =>
            {
                // Username and Password in the Domain own these rules; Identity checks only uniqueness.
                options.User.AllowedUserNameCharacters = "";
                options.User.RequireUniqueEmail = false;
                options.Password.RequiredLength = Password.MinimumLength;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
            })
            .AddEntityFrameworkStores<AmberRowDbContext>();
        services
            .AddDataProtection()
            .SetApplicationName("AmberRow")
            .PersistKeysToDbContext<AmberRowDbContext>();
        services.AddScoped<IOwnerAccounts, OwnerAccounts>();
        services.AddScoped<IInvitations, Invitations>();
        services.AddScoped<IInvitationRepository, Invitations>();
        return services;
    }
}
