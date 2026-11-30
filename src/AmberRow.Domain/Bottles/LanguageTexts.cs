namespace AmberRow.Domain.Bottles;

public sealed record LanguageTexts(
    string Language,
    string? Description,
    string? Nose,
    string? Palate,
    string? Finish
);
