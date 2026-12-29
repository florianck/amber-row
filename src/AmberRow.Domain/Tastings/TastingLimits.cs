namespace AmberRow.Domain.Tastings;

public sealed record TastingLimits(
    int Allowance = TastingLimits.DefaultAllowance,
    int Budget = TastingLimits.DefaultBudget
)
{
    public const int DefaultAllowance = 10;

    // About 2 to 4 EUR a month at roughly 3 to 6 cents per suggestion (ADR-0030).
    public const int DefaultBudget = 60;
}
