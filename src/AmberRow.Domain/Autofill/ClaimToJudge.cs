namespace AmberRow.Domain.Autofill;

public sealed record ClaimToJudge(
    LookupField Field,
    IReadOnlyList<string> Parts,
    IReadOnlyList<QuoteToJudge> Quotes
);
