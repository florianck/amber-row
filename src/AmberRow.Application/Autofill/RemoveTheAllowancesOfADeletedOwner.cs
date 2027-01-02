namespace AmberRow.Application.Autofill;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Autofill;

internal sealed class RemoveTheAllowancesOfADeletedOwner(
    IAllowanceAndBudgetRepository allowances,
    ILookupAllowanceAndBudgetRepository lookupAllowances
) : IInTransactionHandler<OwnerDeleted>
{
    public async Task Handle(OwnerDeleted domainEvent, CancellationToken cancellationToken)
    {
        await allowances.RemoveEveryAllowanceOf(domainEvent.Owner, cancellationToken);
        await lookupAllowances.RemoveEveryAllowanceOf(domainEvent.Owner, cancellationToken);
    }
}
