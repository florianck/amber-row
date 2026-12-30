namespace AmberRow.Domain.Autofill;

public sealed class AutofillBudget
{
    private AutofillBudget(CalendarMonth month, int used)
    {
        Month = month;
        Used = used;
    }

    public CalendarMonth Month { get; private set; }

    public int Used { get; private set; }

    public static AutofillBudget Unused(CalendarMonth month) => new(month, used: 0);

    public bool IsUsedUpBy(int budget) => Used >= budget;

    internal void Reserve() => Used++;

    internal void Release() => Used = Math.Max(0, Used - 1);
}
