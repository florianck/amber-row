namespace AmberRow.Domain.Bottles;

public sealed class BottleTexts
{
    public const int DescriptionMaximumLength = 2000;
    public const int TastingNoteMaximumLength = 500;

    private BottleTexts(
        LanguageTag language,
        string? description,
        string? nose,
        string? palate,
        string? finish
    )
    {
        Language = language;
        Description = description;
        Nose = nose;
        Palate = palate;
        Finish = finish;
    }

    public LanguageTag Language { get; private set; }

    public string? Description { get; private set; }

    public string? Nose { get; private set; }

    public string? Palate { get; private set; }

    public string? Finish { get; private set; }

    public LanguageTexts ToLanguageTexts() =>
        new(Language.Value, Description, Nose, Palate, Finish);

    internal void Replace(BottleTexts typed)
    {
        Description = typed.Description;
        Nose = typed.Nose;
        Palate = typed.Palate;
        Finish = typed.Finish;
    }

    internal static BottleTexts Empty(LanguageTag language) =>
        new(language, description: null, nose: null, palate: null, finish: null);

    internal static Result<BottleTexts> Create(LanguageTexts typed)
    {
        if (LanguageTag.Create(typed.Language).IsFailure(out var invalid, out var language))
        {
            return invalid;
        }

        var texts = new BottleTexts(
            language,
            Typed.Text(typed.Description),
            Typed.Text(typed.Nose),
            Typed.Text(typed.Palate),
            Typed.Text(typed.Finish)
        );
        return
            Typed.IsLongerThan(texts.Description, DescriptionMaximumLength)
            || new[] { texts.Nose, texts.Palate, texts.Finish }.Any(note =>
                Typed.IsLongerThan(note, TastingNoteMaximumLength)
            )
            ? BottlesErrors.TextTooLong
            : texts;
    }
}
