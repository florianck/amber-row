namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Auth;

public sealed class TastingAllowance
{
    private TastingAllowance(OwnerId owner, CalendarMonth month, int used)
    {
        Owner = owner;
        Month = month;
        Used = used;
    }

    public OwnerId Owner { get; private set; }

    public CalendarMonth Month { get; private set; }

    public int Used { get; private set; }

    public static TastingAllowance Unused(OwnerId owner, CalendarMonth month) =>
        new(owner, month, used: 0);

    public int RemainingOf(int allowance) => Math.Max(0, allowance - Used);

    public Result<int> Reserve(TastingLimits limits, TastingBudget budget)
    {
        if (RemainingOf(limits.Allowance) == 0)
        {
            return TastingsErrors.AllowanceUsedUp;
        }

        if (budget.IsUsedUpBy(limits.Budget))
        {
            return TastingsErrors.BudgetUsedUp;
        }

        Used++;
        budget.Reserve();
        return RemainingOf(limits.Allowance);
    }

    public void Release(TastingBudget budget)
    {
        Used = Math.Max(0, Used - 1);
        budget.Release();
    }
}
