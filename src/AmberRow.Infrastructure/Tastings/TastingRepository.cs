namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Domain;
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

    public async Task<Result<Tasting>> Change(
        TastingId id,
        Func<Tasting, Task<Result>> change,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM cabinets WHERE id = (SELECT cabinet_id FROM tastings WHERE id = {id.Value}) FOR KEY SHARE",
            cancellationToken
        );
        await db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM tastings WHERE id = {id.Value} FOR UPDATE",
            cancellationToken
        );
        if (await Find(id, cancellationToken) is not { } tasting)
        {
            return TastingsErrors.NotFound;
        }

        if ((await change(tasting)).IsFailure(out var refused))
        {
            return refused;
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return tasting;
    }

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

    public async Task<Result<Tasting>> Add(
        CabinetId cabinet,
        Func<Task<Result<Tasting>>> plan,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var kept = await db
            .Database.SqlQuery<int>(
                $"SELECT 1 AS \"Value\" FROM cabinets WHERE id = {cabinet.Value} FOR KEY SHARE"
            )
            .ToListAsync(cancellationToken);
        if (kept.Count == 0)
        {
            return TastingsErrors.NotFound;
        }

        if ((await plan()).IsFailure(out var refused, out var tasting))
        {
            return refused;
        }

        db.Tastings.Add(tasting);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return tasting;
    }

    public void Remove(Tasting tasting) => db.Tastings.Remove(tasting);

    public Task RemoveEveryTastingIn(CabinetId cabinet, CancellationToken cancellationToken) =>
        db
            .Tastings.IgnoreQueryFilters([OwnerColumns.MembershipFilter])
            .Where(tasting => tasting.Cabinet == cabinet)
            .ExecuteDeleteAsync(cancellationToken);
}
