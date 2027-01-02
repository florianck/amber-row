namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal sealed record LookupAllowance(int Remaining, int Total, string Month)
{
    public static LookupAllowance From(RemainingAllowance remaining) =>
        new(remaining.Remaining, remaining.Allowance, remaining.Month.ToString());
}
