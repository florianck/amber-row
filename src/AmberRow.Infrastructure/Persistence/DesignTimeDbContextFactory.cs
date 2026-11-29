namespace AmberRow.Infrastructure.Persistence;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

internal sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AmberRowDbContext>
{
    // `dotnet ef` needs a connection string to build the model; the migration bundle receives the real one via --connection.
    private const string LocalConnectionString =
        "Host=localhost;Database=amberrow;Username=amberrow;Password=amberrow";

    public AmberRowDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<AmberRowDbContext>();
        options.UseAmberRowDatabase(LocalConnectionString);
        return new AmberRowDbContext(options.Options);
    }
}
