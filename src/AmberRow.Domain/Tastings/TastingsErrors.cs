namespace AmberRow.Domain.Tastings;

public static class TastingsErrors
{
    public static Error AllowanceUsedUp => new("tastings.allowance-used-up", ErrorKind.Conflict);

    public static Error BudgetUsedUp => new("tastings.budget-used-up", ErrorKind.Conflict);

    public static Error NotFound => new("tastings.not-found", ErrorKind.NotFound);

    public static Error TitleInvalid => new("tastings.title-invalid", ErrorKind.Invalid);

    public static Error TastersOutOfRange =>
        new("tastings.tasters-out-of-range", ErrorKind.Invalid);

    public static Error BottleCountOutOfRange =>
        new("tastings.bottle-count-out-of-range", ErrorKind.Invalid);

    public static Error BottleRepeated => new("tastings.bottle-repeated", ErrorKind.Invalid);

    public static Error BottleNotSuitable => new("tastings.bottle-not-suitable", ErrorKind.Invalid);

    public static Error SuggestionFailed =>
        new("tastings.suggestion-failed", ErrorKind.Unavailable);
}
