namespace AmberRow.Domain.Autofill;

public static class AutofillErrors
{
    public static Error AllowanceUsedUp => new("autofill.allowance-used-up", ErrorKind.Conflict);

    public static Error BudgetUsedUp => new("autofill.budget-used-up", ErrorKind.Conflict);

    public static Error LookupAllowanceUsedUp =>
        new("autofill.lookup-allowance-used-up", ErrorKind.Conflict);

    public static Error LookupBudgetUsedUp =>
        new("autofill.lookup-budget-used-up", ErrorKind.Conflict);

    public static Error NameInvalid => new("autofill.name-invalid", ErrorKind.Invalid);

    public static Error ValueInvalid => new("autofill.value-invalid", ErrorKind.Invalid);

    public static Error PhotoRequired => new("autofill.photo-required", ErrorKind.Invalid);

    public static Error TooManyPhotos => new("autofill.too-many-photos", ErrorKind.Invalid);

    public static Error PhotoRepeated => new("autofill.photo-repeated", ErrorKind.Invalid);

    public static Error ReadingFailed => new("autofill.reading-failed", ErrorKind.Unavailable);

    public static Error LookupFailed => new("autofill.lookup-failed", ErrorKind.Unavailable);
}
