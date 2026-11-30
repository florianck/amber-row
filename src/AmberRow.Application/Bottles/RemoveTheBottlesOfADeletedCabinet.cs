namespace AmberRow.Application.Bottles;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets.Events;

internal sealed class RemoveTheBottlesOfADeletedCabinet(IBottleRepository bottles)
    : IInTransactionHandler<CabinetDeleted>
{
    public Task Handle(CabinetDeleted domainEvent, CancellationToken cancellationToken) =>
        bottles.RemoveEveryBottleIn(domainEvent.Cabinet, cancellationToken);
}
