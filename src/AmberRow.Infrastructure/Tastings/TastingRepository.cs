namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class TastingRepository(AmberRowDbContext db) : ITastingRepository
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

    public Task<Tasting?> Find(TastingId id, CancellationToken cancellationToken) =>
        db.Tastings.SingleOrDefaultAsync(tasting => tasting.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Tasting>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        await db
            .Tastings.AsNoTracking()
            .Where(tasting => tasting.Cabinet == cabinet)
            .OrderByDescending(tasting => tasting.CreatedAt)
            .ThenBy(tasting => tasting.Id)
            .ToListAsync(cancellationToken);

    public void Add(Tasting tasting) => db.Tastings.Add(tasting);

    public void Remove(Tasting tasting) => db.Tastings.Remove(tasting);

    public Task RemoveEveryTastingIn(CabinetId cabinet, CancellationToken cancellationToken) =>
        db
            .Tastings.IgnoreQueryFilters([OwnerColumns.MembershipFilter])
            .Where(tasting => tasting.Cabinet == cabinet)
            .ExecuteDeleteAsync(cancellationToken);
}
