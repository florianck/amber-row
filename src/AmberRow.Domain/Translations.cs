namespace AmberRow.Domain;

public static class Translations
{
    public static T In<T>(
        IReadOnlyCollection<T> translations,
        Func<T, LanguageTag> languageOf,
        LanguageTag wanted,
        LanguageTag sourceLanguage
    )
        where T : class =>
        translations.FirstOrDefault(translation => languageOf(translation) == wanted)
        ?? translations.FirstOrDefault(translation => languageOf(translation) == wanted.Primary)
        ?? translations.Single(translation => languageOf(translation) == sourceLanguage);
}
