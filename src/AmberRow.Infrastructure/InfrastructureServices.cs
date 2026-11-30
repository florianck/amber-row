namespace AmberRow.Infrastructure;

using AmberRow.Application.Status;
using AmberRow.Infrastructure.Auth;
using AmberRow.Infrastructure.Persistence;
using AmberRow.Infrastructure.Status;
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
        services.AddAuthInfrastructure();
        services.AddScoped<IStatusReader, StatusReader>();
        return services;
    }

    public static async Task MigrateDatabase(
        this IServiceProvider services,
        CancellationToken cancellationToken
    )
    {
        await using var scope = services.CreateAsyncScope();
        await scope
            .ServiceProvider.GetRequiredService<AmberRowDbContext>()
            .Database.MigrateAsync(cancellationToken);
    }
}
