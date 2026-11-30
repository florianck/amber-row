namespace AmberRow.Application.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public interface IBottleReader
{
    Task<IReadOnlyList<BottleSummary>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    );

    Task<BottleDetails?> Find(BottleId id, CancellationToken cancellationToken);

    Task<IReadOnlySet<PhotoKey>> ReferencedPhotos(CancellationToken cancellationToken);
}
