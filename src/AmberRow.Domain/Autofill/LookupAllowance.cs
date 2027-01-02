namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Auth;

public sealed class LookupAllowance
{
    private LookupAllowance(OwnerId owner, CalendarMonth month, int used)
    {
        Owner = owner;
        Month = month;
        Used = used;
    }

    public OwnerId Owner { get; private set; }

    public CalendarMonth Month { get; private set; }

    public int Used { get; private set; }

    public static LookupAllowance Unused(OwnerId owner, CalendarMonth month) =>
        new(owner, month, used: 0);

    public int RemainingOf(int allowance) => Math.Max(0, allowance - Used);

    public Result<int> Reserve(LookupLimits limits, LookupBudget budget)
    {
        if (RemainingOf(limits.Allowance) == 0)
        {
            return AutofillErrors.LookupAllowanceUsedUp;
        }

        if (budget.IsUsedUpBy(limits.Budget))
        {
            return AutofillErrors.LookupBudgetUsedUp;
        }

        Used++;
        budget.Reserve();
        return RemainingOf(limits.Allowance);
    }

    public void Release(LookupBudget budget)
    {
        Used = Math.Max(0, Used - 1);
        budget.Release();
    }
}
