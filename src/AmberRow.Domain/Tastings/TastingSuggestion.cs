namespace AmberRow.Domain.Tastings;

public sealed record TastingSuggestion(
    string Title,
    string Thread,
    IReadOnlyList<SuggestedDram> Drams
);
