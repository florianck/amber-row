namespace AmberRow.Infrastructure.Cabinets;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class CabinetRepository(AmberRowDbContext db) : ICabinetRepository
{
    public void Add(Cabinet cabinet) => db.Cabinets.Add(cabinet);

    public void Remove(Cabinet cabinet) => db.Cabinets.Remove(cabinet);

    public Task<Cabinet?> Find(CabinetId id, CancellationToken cancellationToken) =>
        db.Cabinets.SingleOrDefaultAsync(cabinet => cabinet.Id == id, cancellationToken);

    public Task RemoveEveryCabinetOf(OwnerId owner, CancellationToken cancellationToken) =>
        db
            .Cabinets.IgnoreQueryFilters([OwnerColumns.OwnershipFilter])
            .Where(cabinet => cabinet.Owner == owner)
            .ExecuteDeleteAsync(cancellationToken);
}
