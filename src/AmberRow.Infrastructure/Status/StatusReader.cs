namespace AmberRow.Infrastructure.Status;

using AmberRow.Application.Status;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class StatusReader(AmberRowDbContext db) : IStatusReader
{
    public async Task<string> ReadSchema(CancellationToken cancellationToken)
    {
        var applied = await db.Database.GetAppliedMigrationsAsync(cancellationToken);
        return applied.LastOrDefault()
            ?? throw new InvalidOperationException("The database has no migrations applied.");
    }
}
