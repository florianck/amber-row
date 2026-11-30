namespace AmberRow.Api.Autofill;

using DomainCategory = AmberRow.Domain.SpiritCategory;
using DomainSource = AmberRow.Domain.Autofill.FieldSource;

internal static class Suggestions
{
    public static TextSuggestion? Text(Domain.Autofill.Suggested<string>? suggested) =>
        suggested is null ? null : new(suggested.Value, SourceOf(suggested.Source));

    public static NumberSuggestion? Number(Domain.Autofill.Suggested<int>? suggested) =>
        suggested is null ? null : new(suggested.Value, SourceOf(suggested.Source));

    public static NumberSuggestion? Number(Domain.Autofill.Suggested<decimal>? suggested) =>
        suggested is null ? null : new(suggested.Value, SourceOf(suggested.Source));

    public static SpiritCategorySuggestion? Category(
        Domain.Autofill.Suggested<DomainCategory>? suggested
    ) =>
        suggested is null
            ? null
            : new(SpiritCategories.From(suggested.Value), SourceOf(suggested.Source));

    private static FieldSource SourceOf(DomainSource source) =>
        source switch
        {
            DomainSource.Label => FieldSource.Label,
            DomainSource.ModelKnowledge => FieldSource.ModelKnowledge,
            _ => throw new ArgumentOutOfRangeException(nameof(source), source, message: null),
        };
}
