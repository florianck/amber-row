namespace AmberRow.Api.Autofill;

using AmberRow.Domain;

internal static class Suggestions
{
    public static TextSuggestion? Text(Domain.Autofill.Suggested<string>? suggested) =>
        suggested is null ? null : new(suggested.Value, suggested.Source);

    public static NumberSuggestion? Number(Domain.Autofill.Suggested<int>? suggested) =>
        suggested is null ? null : new(suggested.Value, suggested.Source);

    public static NumberSuggestion? Number(Domain.Autofill.Suggested<decimal>? suggested) =>
        suggested is null ? null : new(suggested.Value, suggested.Source);

    public static SpiritCategorySuggestion? Category(
        Domain.Autofill.Suggested<SpiritCategory>? suggested
    ) => suggested is null ? null : new(suggested.Value, suggested.Source);
}
