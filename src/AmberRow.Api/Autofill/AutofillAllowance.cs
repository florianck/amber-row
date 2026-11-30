namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal sealed record AutofillAllowance(int Remaining, int Total, string Month)
{
    public static AutofillAllowance From(RemainingAllowance remaining) =>
        new(remaining.Remaining, remaining.Allowance, remaining.Month.ToString());
}
