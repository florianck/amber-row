namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Tastings;

public sealed class Tastings(
    ITastingAllowanceAndBudgetRepository allowancesAndBudgets,
    ICurrentOwner currentOwner,
    TimeProvider clock,
    TastingLimits limits
)
{
    public async Task<RemainingAllowance> Allowance(CancellationToken cancellationToken)
    {
        var owner = SignedInOwner();
        var month = CalendarMonth.Of(clock.GetUtcNow());
        var allowance = await allowancesAndBudgets.FindAllowance(owner, month, cancellationToken)
            ?? TastingAllowance.Unused(owner, month);
        return new(allowance.RemainingOf(limits.Allowance), limits.Allowance, month);
    }

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner uses Tastings.");
}
