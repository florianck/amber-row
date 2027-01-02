namespace AmberRow.Infrastructure;

using AmberRow.Application;
using AmberRow.Application.Status;
using AmberRow.Domain;
using AmberRow.Infrastructure.Auth;
using AmberRow.Infrastructure.Autofill;
using AmberRow.Infrastructure.Bottles;
using AmberRow.Infrastructure.Cabinets;
using AmberRow.Infrastructure.Menus;
using AmberRow.Infrastructure.Persistence;
using AmberRow.Infrastructure.Photos;
using AmberRow.Infrastructure.Status;
using AmberRow.Infrastructure.Tastings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

public static class InfrastructureServices
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration
    )
    {
        services.AddScoped<DomainEventDispatcher>();
        services.AddDbContext<AmberRowDbContext>(options =>
            options.UseAmberRowDatabase(
                configuration.GetConnectionString(Database.ConnectionStringName)
                    ?? throw new InvalidOperationException(
                        $"The connection string 'ConnectionStrings:{Database.ConnectionStringName}' is not configured."
                    )
            )
        );
        services.AddScoped<IUnitOfWork>(provider =>
            provider.GetRequiredService<AmberRowDbContext>()
        );
        services.AddAuthInfrastructure();
        services.AddCabinetsInfrastructure();
        services.AddBottlesInfrastructure();
        services.AddMenusInfrastructure(configuration);
        services.AddPhotoStore(configuration);
        services.AddAutofillInfrastructure(configuration);
        services.AddTastingsInfrastructure();
        services.AddScoped<IStatusReader, StatusReader>();
        services.AddSingleton<IReceipts, DataProtectedReceipts>();
        return services;
    }

    public static Task MigrateDatabase(
        this IServiceProvider services,
        CancellationToken cancellationToken
    ) => services.MigrateDatabaseTo(targetMigration: null, cancellationToken);

    public static async Task MigrateDatabaseTo(
        this IServiceProvider services,
        string? targetMigration,
        CancellationToken cancellationToken
    )
    {
        await using var scope = services.CreateAsyncScope();
        await scope
            .ServiceProvider.GetRequiredService<AmberRowDbContext>()
            .Database.MigrateAsync(targetMigration, cancellationToken);
    }
}
