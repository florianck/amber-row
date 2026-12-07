namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets;

internal sealed class EndTheMembershipsOfADeletedOwner(ICabinetRepository cabinets)
    : IInTransactionHandler<OwnerDeleted>
{
    public async Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken)
    {
        foreach (
            var cabinet in await cabinets.LockEveryCabinetOf(domainEvent.Owner, cancellationToken)
        )
        {
            cabinet.LoseDeletedOwner(domainEvent.Owner);
            if (cabinet.IsDeleted)
            {
                cabinets.Remove(cabinet);
            }
        }
    }
}
