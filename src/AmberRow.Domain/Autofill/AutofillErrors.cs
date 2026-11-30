namespace AmberRow.Domain.Autofill;

public static class AutofillErrors
{
    public static Error AllowanceUsedUp => new("autofill.allowance-used-up", ErrorKind.Conflict);

    public static Error BudgetUsedUp => new("autofill.budget-used-up", ErrorKind.Conflict);

    public static Error ReadingFailed => new("autofill.reading-failed", ErrorKind.Unavailable);
}
