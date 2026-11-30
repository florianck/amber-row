namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets;

internal sealed class RemoveTheCabinetsOfADeletedOwner(ICabinetRepository cabinets)
    : IInTransactionHandler<OwnerDeleted>
{
    public Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken) =>
        cabinets.RemoveEveryCabinetOf(domainEvent.Owner, cancellationToken);
}
