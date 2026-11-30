namespace AmberRow.Domain.Autofill;

public sealed record AutofillLimits(
    int Allowance = AutofillLimits.DefaultAllowance,
    int Budget = AutofillLimits.DefaultBudget
)
{
    public const int DefaultAllowance = 30;

    // About 10 EUR a month at roughly 1.5 cents per Sonnet call with one label photo (ADR-0015).
    public const int DefaultBudget = 600;
}
