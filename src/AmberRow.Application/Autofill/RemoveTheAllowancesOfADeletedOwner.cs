namespace AmberRow.Application.Autofill;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Autofill;

internal sealed class RemoveTheAllowancesOfADeletedOwner(IAllowanceAndBudgetRepository allowances)
    : IInTransactionHandler<OwnerDeleted>
{
    public Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken) =>
        allowances.RemoveEveryAllowanceOf(domainEvent.Owner, cancellationToken);
}
