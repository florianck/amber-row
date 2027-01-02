namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal sealed record LookupResult(
    bool Found,
    LookedUpFields Fields,
    string Receipt,
    LookupAllowance Allowance
)
{
    public static LookupResult From(FinishedLookup finished) =>
        new(
            finished.Lookup.Found,
            LookedUpFields.From(finished.Lookup.Values),
            finished.Receipt,
            LookupAllowance.From(finished.Allowance)
        );
}
