namespace AmberRow.Domain.Autofill;

public sealed class AutofillBudget
{
    private AutofillBudget(AutofillMonth month, int used)
    {
        Month = month;
        Used = used;
    }

    public AutofillMonth Month { get; private set; }

    public int Used { get; private set; }

    public static AutofillBudget Unused(AutofillMonth month) => new(month, used: 0);

    public bool IsUsedUpBy(int budget) => Used >= budget;

    internal void Reserve() => Used++;

    internal void Release() => Used = Math.Max(0, Used - 1);
}
