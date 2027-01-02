namespace AmberRow.Domain.Autofill;

public sealed record LookupLimits(
    int Allowance = LookupLimits.DefaultAllowance,
    int Budget = LookupLimits.DefaultBudget
)
{
    public const int DefaultAllowance = 10;

    public const int DefaultBudget = 40;
}
