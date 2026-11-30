namespace AmberRow.Infrastructure.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class BottleRepository(AmberRowDbContext db) : IBottleRepository
{
    // The Cabinets feature owns the cabinets table; the Bottles feature reads only who owns a Cabinet, so it stays free of the Cabinet aggregate.
    public async Task<OwnerId?> OwnerOfCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        (
            await db
                .Database.SqlQuery<Guid>(
                    $"SELECT owner_id AS \"Value\" FROM cabinets WHERE id = {cabinet.Value}"
                )
                .ToListAsync(cancellationToken)
        )
            .Select(owner => (OwnerId?)new OwnerId(owner))
            .SingleOrDefault();

    public Task<Bottle?> Find(BottleId id, CancellationToken cancellationToken) =>
        db.Bottles.SingleOrDefaultAsync(bottle => bottle.Id == id, cancellationToken);

    public void Add(Bottle bottle) => db.Bottles.Add(bottle);

    public void Remove(Bottle bottle) => db.Bottles.Remove(bottle);

    public Task RemoveEveryBottleOf(OwnerId owner, CancellationToken cancellationToken) =>
        db
            .Bottles.IgnoreQueryFilters([OwnerColumns.OwnershipFilter])
            .Where(bottle => bottle.Owner == owner)
            .ExecuteDeleteAsync(cancellationToken);

    public Task RemoveEveryBottleIn(CabinetId cabinet, CancellationToken cancellationToken) =>
        db
            .Bottles.IgnoreQueryFilters([OwnerColumns.OwnershipFilter])
            .Where(bottle => bottle.Cabinet == cabinet)
            .ExecuteDeleteAsync(cancellationToken);
}
