namespace AmberRow.Api.Autofill;

internal sealed record AutofillSuggestion(
    bool Recognised,
    SuggestedFields Fields,
    AutofillAllowance Allowance
)
{
    public static AutofillSuggestion From(Application.Autofill.AutofillSuggestion suggestion) =>
        new(
            suggestion.Reading.Recognised,
            SuggestedFields.From(suggestion.Reading),
            AutofillAllowance.From(suggestion.Allowance)
        );
}
