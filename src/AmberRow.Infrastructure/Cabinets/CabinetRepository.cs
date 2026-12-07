namespace AmberRow.Infrastructure.Cabinets;

using AmberRow.Domain;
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

    public async Task<Result> ChangeMembership(
        CabinetId id,
        Func<Cabinet?, Result> change,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await Lock(id, cancellationToken);
        if (change(await Find(id, cancellationToken)).IsFailure(out var refused))
        {
            return refused;
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Result.Success;
    }

    public async Task<Cabinet?> LockForMembershipChange(
        CabinetId id,
        CancellationToken cancellationToken
    )
    {
        await Lock(id, cancellationToken);
        return await db
            .Cabinets.IgnoreQueryFilters([OwnerColumns.MembershipFilter])
            .SingleOrDefaultAsync(cabinet => cabinet.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Cabinet>> LockEveryCabinetOf(
        OwnerId member,
        CancellationToken cancellationToken
    )
    {
        // Locking in id order lets concurrent account deletions wait for each other instead of deadlocking.
        await db.Database.ExecuteSqlAsync(
            $"""
            SELECT 1 FROM cabinets
            WHERE id IN (SELECT cabinet_id FROM cabinet_members WHERE owner_id = {member.Value})
            ORDER BY id
            FOR UPDATE
            """,
            cancellationToken
        );
        return await db
            .Cabinets.IgnoreQueryFilters([OwnerColumns.MembershipFilter])
            .Where(cabinet => cabinet.Members.Any(existing => existing.Owner == member))
            .ToListAsync(cancellationToken);
    }

    // Membership changes lock the Cabinet's row, so concurrent ones see each other's result and the last Member is never removed.
    private Task<int> Lock(CabinetId id, CancellationToken cancellationToken) =>
        db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM cabinets WHERE id = {id.Value} FOR UPDATE",
            cancellationToken
        );
}
