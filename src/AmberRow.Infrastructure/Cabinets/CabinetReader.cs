namespace AmberRow.Infrastructure.Cabinets;

using AmberRow.Application.Cabinets;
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
}
