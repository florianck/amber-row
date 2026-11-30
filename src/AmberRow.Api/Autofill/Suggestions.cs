namespace AmberRow.Api.Autofill;

using DomainCategory = AmberRow.Domain.Autofill.SuggestedSpiritCategory;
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
    ) => suggested is null ? null : new(CategoryOf(suggested.Value), SourceOf(suggested.Source));

    private static FieldSource SourceOf(DomainSource source) =>
        source switch
        {
            DomainSource.Label => FieldSource.Label,
            DomainSource.ModelKnowledge => FieldSource.ModelKnowledge,
            _ => throw new ArgumentOutOfRangeException(nameof(source), source, message: null),
        };

    private static SuggestedSpiritCategory CategoryOf(DomainCategory category) =>
        category switch
        {
            DomainCategory.Whisky => SuggestedSpiritCategory.Whisky,
            DomainCategory.BrandyAndCognac => SuggestedSpiritCategory.BrandyAndCognac,
            DomainCategory.Rum => SuggestedSpiritCategory.Rum,
            DomainCategory.Gin => SuggestedSpiritCategory.Gin,
            DomainCategory.Vodka => SuggestedSpiritCategory.Vodka,
            DomainCategory.TequilaAndMezcal => SuggestedSpiritCategory.TequilaAndMezcal,
            DomainCategory.Liqueur => SuggestedSpiritCategory.Liqueur,
            DomainCategory.Other => SuggestedSpiritCategory.Other,
            _ => throw new ArgumentOutOfRangeException(nameof(category), category, message: null),
        };
}
