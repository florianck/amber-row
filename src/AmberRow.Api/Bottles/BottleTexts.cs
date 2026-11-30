namespace AmberRow.Api.Bottles;

using AmberRow.Domain.Bottles;

internal sealed record BottleTexts(
    string Language,
    string? Description = null,
    string? Nose = null,
    string? Palate = null,
    string? Finish = null
)
{
    public static BottleTexts From(LanguageTexts texts) =>
        new(texts.Language, texts.Description, texts.Nose, texts.Palate, texts.Finish);

    public LanguageTexts ToDomain() => new(Language, Description, Nose, Palate, Finish);
}
