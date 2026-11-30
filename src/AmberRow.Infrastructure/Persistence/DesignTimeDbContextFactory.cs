namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Application;
using AmberRow.Domain.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

internal sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AmberRowDbContext>
{
    // `dotnet ef` needs a connection string to build the model but never connects with it; the migration bundle receives the real one via --connection.
    private const string LocalConnectionString = "Host=localhost;Database=amberrow";

    public AmberRowDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<AmberRowDbContext>();
        options.UseAmberRowDatabase(LocalConnectionString);
        return new AmberRowDbContext(
            options.Options,
            new DomainEventDispatcher(new NoServices()),
            new NobodySignedIn()
        );
    }

    private sealed class NobodySignedIn : ICurrentOwner
    {
        public OwnerId? Id => null;
    }

    private sealed class NoServices : IServiceProvider
    {
        public object? GetService(Type serviceType) => null;
    }
}
