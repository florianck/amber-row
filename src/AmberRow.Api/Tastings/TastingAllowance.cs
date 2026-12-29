namespace AmberRow.Api.Tastings;

using AmberRow.Application.Tastings;

internal sealed record TastingAllowance(int Remaining, int Total, string Month)
{
    public static TastingAllowance From(RemainingAllowance remaining) =>
        new(remaining.Remaining, remaining.Allowance, remaining.Month.ToString());
}
