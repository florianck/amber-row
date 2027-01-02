namespace AmberRow.Application.Autofill;

public sealed record FinishedLookup(Lookup Lookup, string Receipt, RemainingAllowance Allowance);
