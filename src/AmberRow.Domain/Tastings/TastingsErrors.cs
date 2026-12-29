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

    public static Error LineUpEntryInvalid =>
        new("tastings.line-up-entry-invalid", ErrorKind.Invalid);

    public static Error FavouriteUnknown => new("tastings.favourite-unknown", ErrorKind.Invalid);

    public static Error WishTooLong => new("tastings.wish-too-long", ErrorKind.Invalid);

    public static Error TooFewBottles => new("tastings.too-few-bottles", ErrorKind.Conflict);

    public static Error DramGone => new("tastings.dram-gone", ErrorKind.Conflict);

    public static Error AlreadyCompleted => new("tastings.already-completed", ErrorKind.Conflict);

    public static Error SuggestionFailed =>
        new("tastings.suggestion-failed", ErrorKind.Unavailable);
}
