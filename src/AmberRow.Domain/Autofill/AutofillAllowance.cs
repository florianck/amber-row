namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Auth;

public sealed class AutofillAllowance
{
    private AutofillAllowance(OwnerId owner, AutofillMonth month, int used)
    {
        Owner = owner;
        Month = month;
        Used = used;
    }

    public OwnerId Owner { get; private set; }

    public AutofillMonth Month { get; private set; }

    public int Used { get; private set; }

    public static AutofillAllowance Unused(OwnerId owner, AutofillMonth month) =>
        new(owner, month, used: 0);

    public int RemainingOf(int allowance) => Math.Max(0, allowance - Used);

    public Result<int> Reserve(AutofillLimits limits, AutofillBudget budget)
    {
        if (RemainingOf(limits.Allowance) == 0)
        {
            return AutofillErrors.AllowanceUsedUp;
        }

        if (budget.IsUsedUpBy(limits.Budget))
        {
            return AutofillErrors.BudgetUsedUp;
        }

        Used++;
        budget.Reserve();
        return RemainingOf(limits.Allowance);
    }

    public void Release(AutofillBudget budget)
    {
        Used = Math.Max(0, Used - 1);
        budget.Release();
    }
}
