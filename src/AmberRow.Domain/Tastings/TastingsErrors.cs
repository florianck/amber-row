namespace AmberRow.Domain.Tastings;

public static class TastingsErrors
{
    public static Error AllowanceUsedUp => new("tastings.allowance-used-up", ErrorKind.Conflict);

    public static Error BudgetUsedUp => new("tastings.budget-used-up", ErrorKind.Conflict);
}
