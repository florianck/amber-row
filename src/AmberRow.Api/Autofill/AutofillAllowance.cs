namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal sealed record AutofillAllowance(
    int Remaining,
    int Total,
    string Month,
    LookupsLeft Lookups
)
{
    public static AutofillAllowance From(RemainingAllowance scans, RemainingAllowance lookups) =>
        new(
            scans.Remaining,
            scans.Allowance,
            scans.Month.ToString(),
            new(lookups.Remaining, lookups.Allowance)
        );
}
