namespace AmberRow.Infrastructure.Bottles;

using AmberRow.Application.Bottles;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class BottleReader(AmberRowDbContext db) : IBottleReader
{
    public async Task<IReadOnlyList<BottleSummary>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        [
            .. (
                await db
                    .Bottles.AsNoTracking()
                    .IgnoreAutoIncludes()
                    .AsSplitQuery()
                    .Where(bottle => bottle.Cabinet == cabinet)
                    .OrderBy(bottle => EF.Functions.Collate(bottle.Name, Collations.ReadingOrder))
                    .ThenBy(bottle => bottle.Id)
                    .ToListAsync(cancellationToken)
            ).Select(BottleSummary.Of),
        ];

    public async Task<BottleDetails?> Find(BottleId id, CancellationToken cancellationToken) =>
        await db
            .Bottles.AsNoTracking()
            .SingleOrDefaultAsync(bottle => bottle.Id == id, cancellationToken)
            is { } found
            ? BottleDetails.Of(found)
            : null;

    public async Task<IReadOnlySet<PhotoKey>> ReferencedPhotos(CancellationToken cancellationToken)
    {
        var everyBottle = db
            .Bottles.AsNoTracking()
            .IgnoreQueryFilters([OwnerColumns.MembershipFilter]);
        var mainPhotos = await everyBottle
            .Select(bottle => bottle.MainPhoto)
            .Where(photo => photo != null)
            .ToListAsync(cancellationToken);
        var furtherPhotos = await everyBottle
            .SelectMany(bottle => bottle.FurtherPhotos.Select(further => further.Key))
            .ToListAsync(cancellationToken);
        return mainPhotos.OfType<PhotoKey>().Concat(furtherPhotos).ToHashSet();
    }
}
