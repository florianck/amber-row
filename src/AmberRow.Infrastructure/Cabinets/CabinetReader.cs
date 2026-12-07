namespace AmberRow.Infrastructure.Cabinets;

using AmberRow.Application.Cabinets;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class CabinetReader(AmberRowDbContext db) : ICabinetReader
{
    public async Task<IReadOnlyList<CabinetSummary>> All(CancellationToken cancellationToken) =>
        await db
            .Cabinets.AsNoTracking()
            .OrderBy(cabinet => EF.Functions.Collate(cabinet.Name, Collations.ReadingOrder))
            .ThenBy(cabinet => cabinet.Id)
            .Select(cabinet => new CabinetSummary(cabinet.Id, cabinet.Name.Value))
            .ToListAsync(cancellationToken);

    public Task<CabinetSummary?> Find(CabinetId id, CancellationToken cancellationToken) =>
        db
            .Cabinets.AsNoTracking()
            .Where(cabinet => cabinet.Id == id)
            .Select(cabinet => new CabinetSummary(cabinet.Id, cabinet.Name.Value))
            .SingleOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<CabinetMember>?> Members(
        CabinetId id,
        CancellationToken cancellationToken
    ) =>
        await db.Cabinets.AnyAsync(cabinet => cabinet.Id == id, cancellationToken)
            ? await MembersOf(id, cancellationToken)
            : null;

    private async Task<IReadOnlyList<CabinetMember>> MembersOf(
        CabinetId id,
        CancellationToken cancellationToken
    ) =>
        [
            .. (
                await db
                    .Database.SqlQuery<MemberRow>(
                        $"""
                        SELECT members.owner_id, owners.user_name
                        FROM cabinet_members members JOIN owners ON owners.id = members.owner_id
                        WHERE members.cabinet_id = {id.Value}
                        """
                    )
                    .OrderBy(row => EF.Functions.Collate(row.UserName, Collations.ReadingOrder))
                    .ToListAsync(cancellationToken)
            ).Select(row => new CabinetMember(new OwnerId(row.OwnerId), row.UserName)),
        ];

    private sealed record MemberRow(Guid OwnerId, string UserName);
}
