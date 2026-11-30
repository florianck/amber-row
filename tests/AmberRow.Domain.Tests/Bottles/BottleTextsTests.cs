namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleTextsTests
{
    private static readonly OwnerId Florian = new(Guid.NewGuid());

    [Fact]
    public void Texts_in_the_Source_Language_are_found_in_it() =>
        Assert.Equal(German, TextsIn(Translated(), "de"));

    [Fact]
    public void Texts_in_a_translated_language_are_found_in_it() =>
        Assert.Equal(English, TextsIn(Translated(), "en"));

    [Fact]
    public void A_regional_language_resolves_through_its_language() =>
        Assert.Equal(English, TextsIn(Translated(), "en-US"));

    [Fact]
    public void A_regional_translation_is_preferred_over_its_language()
    {
        var swiss = new LanguageTexts("de-CH", "Grüezi", Nose: null, Palate: null, Finish: null);

        Assert.Equal(swiss, TextsIn(Translated(swiss), "de-CH"));
        Assert.Equal(German, TextsIn(Translated(swiss), "de-AT"));
    }

    [Fact]
    public void A_missing_translation_falls_back_to_the_Source_Language() =>
        Assert.Equal(German, TextsIn(Translated(), "fr"));

    [Fact]
    public void Without_any_texts_the_Source_Language_has_empty_ones() =>
        Assert.Equal(
            new LanguageTexts("de", Description: null, Nose: null, Palate: null, Finish: null),
            TextsIn(
                Added(
                    new BottleDraft { Name = "Cointreau", SpiritCategory = SpiritCategory.Liqueur }
                ),
                "en"
            )
        );

    [Theory]
    [InlineData("DE", "de")]
    [InlineData(" en-gb ", "en-GB")]
    [InlineData("ZH-HANT-tw", "zh-Hant-TW")]
    [InlineData("sr-latn", "sr-Latn")]
    [InlineData("gsw", "gsw")]
    [InlineData("de-1996", "de-1996")]
    [InlineData("en-AbCdEfGh", "en-abcdefgh")]
    public void Language_tags_are_written_the_BCP_47_way(string typed, string written) =>
        Assert.Equal(written, Created(LanguageTag.Create(typed)).Value);

    [Theory]
    [InlineData("")]
    [InlineData("d")]
    [InlineData("deut")]
    [InlineData("d3")]
    [InlineData("de-")]
    [InlineData("de-a")]
    [InlineData("de-abcdefghi")]
    [InlineData("de_AT")]
    [InlineData("de-a!")]
    public void Malformed_language_tags_are_refused(string typed) =>
        Assert.Equal(
            LanguageErrors.TagInvalid,
            LanguageTag
                .Create(typed)
                .Match(tag => throw new InvalidOperationException(tag.Value), error => error)
        );

    [Fact]
    public void A_malformed_language_tag_keeps_the_code_the_client_translates() =>
        Assert.Equal(
            new Error("languages.tag-invalid", ErrorKind.Invalid),
            LanguageErrors.TagInvalid
        );

    private static readonly LanguageTexts German = new("de", "Weich", "Honig", "Karamell", "Warm");

    private static readonly LanguageTexts English = new("en", "Smooth", "Honey", "Caramel", "Warm");

    private static Bottle Translated(params LanguageTexts[] further) =>
        Added(
            new BottleDraft
            {
                Name = "Metaxa 12 Stars",
                SpiritCategory = SpiritCategory.BrandyAndCognac,
                Texts = [English, German, .. further],
            }
        );

    private static Bottle Added(BottleDraft draft) =>
        Created(
            Bottle.Add(Florian, new CabinetId(Guid.NewGuid()), Florian, draft, photoIsStored: false)
        );

    private static LanguageTexts TextsIn(Bottle bottle, string language) =>
        bottle.TextsIn(Created(LanguageTag.Create(language))).ToLanguageTexts();

    private static T Created<T>(Result<T> result)
        where T : notnull =>
        result.Match(created => created, error => throw new InvalidOperationException(error.Code));
}
