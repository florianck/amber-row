namespace AmberRow.Domain.Tastings;

public sealed record TastingLimits(
    int Allowance = TastingLimits.DefaultAllowance,
    int Budget = TastingLimits.DefaultBudget
)
{
    public const int DefaultAllowance = 10;

    public const int DefaultBudget = 60;
}
