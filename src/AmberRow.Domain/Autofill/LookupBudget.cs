namespace AmberRow.Domain.Autofill;

public sealed class LookupBudget
{
    private LookupBudget(CalendarMonth month, int used)
    {
        Month = month;
        Used = used;
    }

    public CalendarMonth Month { get; private set; }

    public int Used { get; private set; }

    public static LookupBudget Unused(CalendarMonth month) => new(month, used: 0);

    public bool IsUsedUpBy(int budget) => Used >= budget;

    internal void Reserve() => Used++;

    internal void Release() => Used = Math.Max(0, Used - 1);
}
