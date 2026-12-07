namespace AmberRow.Infrastructure.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class BottleRepository(AmberRowDbContext db) : IBottleRepository
{
    public Task<bool> HasMember(
        CabinetId cabinet,
        OwnerId owner,
        CancellationToken cancellationToken
    ) =>
        db
            .Database.SqlQuery<int>(
                $"SELECT 1 AS \"Value\" FROM cabinet_members WHERE cabinet_id = {cabinet.Value} AND owner_id = {owner.Value}"
            )
            .AnyAsync(cancellationToken);

    public Task<Bottle?> Find(BottleId id, CancellationToken cancellationToken) =>
        db.Bottles.SingleOrDefaultAsync(bottle => bottle.Id == id, cancellationToken);

    public void Add(Bottle bottle) => db.Bottles.Add(bottle);

    public void Remove(Bottle bottle) => db.Bottles.Remove(bottle);

    public Task RemoveEveryBottleIn(CabinetId cabinet, CancellationToken cancellationToken) =>
        db
            .Bottles.IgnoreQueryFilters([OwnerColumns.MembershipFilter])
            .Where(bottle => bottle.Cabinet == cabinet)
            .ExecuteDeleteAsync(cancellationToken);
}
