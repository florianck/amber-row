namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public interface IBottleOnOfferReader
{
    Task<IReadOnlyList<BottleOnOffer>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    );

    Task<IReadOnlyList<BottleOnOffer>> KeptUntilSaved(
        IReadOnlyCollection<BottleId> bottles,
        CancellationToken cancellationToken
    );

    Task<IReadOnlyList<BottleOnTheShelf>> StillIn(
        CabinetId cabinet,
        IReadOnlyCollection<BottleId> bottles,
        CancellationToken cancellationToken
    );
}
