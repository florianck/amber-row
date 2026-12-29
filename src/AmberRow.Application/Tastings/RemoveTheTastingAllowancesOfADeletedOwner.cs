namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Tastings;

internal sealed class RemoveTheTastingAllowancesOfADeletedOwner(
    ITastingAllowanceAndBudgetRepository allowances
) : IInTransactionHandler<OwnerDeleted>
{
    public Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken) =>
        allowances.RemoveEveryAllowanceOf(domainEvent.Owner, cancellationToken);
}
