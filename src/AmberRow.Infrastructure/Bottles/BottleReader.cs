namespace AmberRow.Infrastructure.Bottles;

using AmberRow.Application.Bottles;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class BottleReader(AmberRowDbContext db) : IBottleReader
{
    // ICU's root collation orders names as people read them: case and accents do not split "lagavulin" from "Laphroaig".
    private const string ReadingOrder = "und-x-icu";

    public async Task<IReadOnlyList<BottleSummary>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        [
            .. (
                await db
                    .Bottles.AsNoTracking()
                    .IgnoreAutoIncludes()
                    .Where(bottle => bottle.Cabinet == cabinet)
                    .OrderBy(bottle => EF.Functions.Collate(bottle.Name, ReadingOrder))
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

    public async Task<IReadOnlySet<PhotoKey>> ReferencedPhotos(
        CancellationToken cancellationToken
    ) =>
        (
            await db
                .Bottles.AsNoTracking()
                .IgnoreQueryFilters([OwnerColumns.OwnershipFilter])
                .Select(bottle => bottle.Photo)
                .Where(photo => photo != null)
                .ToListAsync(cancellationToken)
        )
            .OfType<PhotoKey>()
            .ToHashSet();
}
