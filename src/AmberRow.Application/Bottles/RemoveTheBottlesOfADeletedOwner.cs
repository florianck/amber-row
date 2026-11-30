namespace AmberRow.Application.Bottles;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Bottles;

internal sealed class RemoveTheBottlesOfADeletedOwner(IBottleRepository bottles)
    : IInTransactionHandler<OwnerDeleted>
{
    public Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken) =>
        bottles.RemoveEveryBottleOf(domainEvent.Owner, cancellationToken);
}
