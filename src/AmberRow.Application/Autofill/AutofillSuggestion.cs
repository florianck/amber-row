namespace AmberRow.Application.Autofill;

using AmberRow.Domain.Autofill;

public sealed record AutofillSuggestion(
    LabelReading Reading,
    RemainingAllowance Allowance,
    RemainingAllowance Lookups,
    string? Receipt
);
