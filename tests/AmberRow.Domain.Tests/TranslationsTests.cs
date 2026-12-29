namespace AmberRow.Domain.Tests;

using AmberRow.Domain;

public sealed class TranslationsTests
{
    [Fact]
    public void Translations_without_one_in_the_Source_Language_are_refused_loudly_instead_of_returning_nothing()
    {
        var german = LanguageTag
            .Create("de")
            .Match(tag => tag, error => throw new InvalidOperationException(error.Code));
        var french = LanguageTag
            .Create("fr")
            .Match(tag => tag, error => throw new InvalidOperationException(error.Code));

        Assert.Throws<InvalidOperationException>(() =>
            Translations.In(["fr"], _ => french, wanted: german, sourceLanguage: german)
        );
    }
}
