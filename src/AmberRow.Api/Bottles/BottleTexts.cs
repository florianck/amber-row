namespace AmberRow.Api.Bottles;

using System.ComponentModel.DataAnnotations;
using AmberRow.Domain.Bottles;
using DomainTexts = AmberRow.Domain.Bottles.BottleTexts;

internal sealed record BottleTexts(
    string Language,
    [property: MaxLength(DomainTexts.DescriptionMaximumLength)] string? Description = null,
    [property: MaxLength(DomainTexts.TastingNoteMaximumLength)] string? Nose = null,
    [property: MaxLength(DomainTexts.TastingNoteMaximumLength)] string? Palate = null,
    [property: MaxLength(DomainTexts.TastingNoteMaximumLength)] string? Finish = null
)
{
    public static BottleTexts From(LanguageTexts texts) =>
        new(texts.Language, texts.Description, texts.Nose, texts.Palate, texts.Finish);

    public LanguageTexts ToDomain() => new(Language, Description, Nose, Palate, Finish);
}
