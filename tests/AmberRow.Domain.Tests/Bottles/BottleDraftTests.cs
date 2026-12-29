namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tests.Testing;

public sealed class BottleDraftTests
{
    private static readonly BottleDraft Metaxa = new()
    {
        Name = "Metaxa 12 Stars",
        Producer = "Metaxa",
        SpiritCategory = SpiritCategory.BrandyAndCognac,
        Style = "Amber Spirit",
        Country = "GR",
        Region = "Attika",
        AgeInYears = 12,
        AlcoholByVolume = 40.5m,
        VolumeInMillilitres = 700,
        PrivateNote = "Geschenk von Niko, Athen 2025.",
        Texts = [Texts("de", description: "Griechischer Brandy.", palate: "Honig")],
    };

    public static TheoryData<BottleDraft, Error> Refusals =>
        new()
        {
            { Metaxa with { Name = " " }, BottlesErrors.NameRequired },
            { Metaxa with { Name = new string('x', 101) }, BottlesErrors.NameTooLong },
            { Metaxa with { SpiritCategory = null }, BottlesErrors.SpiritCategoryRequired },
            {
                Metaxa with
                {
                    SpiritCategory = (SpiritCategory)99,
                },
                BottlesErrors.SpiritCategoryRequired
            },
            { Metaxa with { Producer = new string('x', 101) }, BottlesErrors.ProducerTooLong },
            { Metaxa with { Style = new string('x', 61) }, BottlesErrors.StyleTooLong },
            { Metaxa with { Country = "XX" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Country = "GRC" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Country = "UK" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Region = new string('x', 61) }, BottlesErrors.RegionTooLong },
            { Metaxa with { AgeInYears = 0 }, BottlesErrors.AgeInvalid },
            { Metaxa with { AgeInYears = 101 }, BottlesErrors.AgeInvalid },
            { Metaxa with { AlcoholByVolume = -0.1m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { AlcoholByVolume = 100.1m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { AlcoholByVolume = 45.25m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { VolumeInMillilitres = 0 }, BottlesErrors.VolumeInvalid },
            { Metaxa with { VolumeInMillilitres = 10_001 }, BottlesErrors.VolumeInvalid },
            { Metaxa with { PrivateNote = new string('x', 1001) }, BottlesErrors.NoteTooLong },
        };

    public static TheoryData<BottleDraft, Error> TextRefusals =>
        new()
        {
            {
                Metaxa with
                {
                    Texts = [Texts("de", description: new string('x', 2001))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", nose: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", palate: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", finish: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            { Metaxa with { Texts = [Texts("deutsch!")] }, LanguageErrors.TagInvalid },
            {
                Metaxa with
                {
                    Texts = [Texts("de", description: "Eins"), Texts("DE", description: "Zwei")],
                },
                BottlesErrors.LanguageRepeated
            },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    [MemberData(nameof(TextRefusals))]
    public void A_draft_that_breaks_a_rule_makes_no_Bottle(BottleDraft draft, Error refusal) =>
        Assert.Equal(refusal, Add(draft).Failed());

    [Theory]
    [MemberData(nameof(Refusals))]
    [MemberData(nameof(TextRefusals))]
    public void A_correction_that_breaks_a_rule_changes_nothing(BottleDraft draft, Error refusal)
    {
        var bottle = Add(Metaxa).Succeeded();

        Assert.Equal(
            refusal,
            bottle
                .Change(
                    new BottleChanges { Draft = draft, OffMenu = true },
                    movedByAMemberOfTheTarget: false
                )
                .Failed()
        );

        Assert.False(bottle.IsOffMenu);
        AssertHasTheDetailsOf(Metaxa, bottle);
    }

    [Fact]
    public void A_draft_breaking_several_rules_is_refused_for_the_first_in_the_forms_order() =>
        Assert.Equal(
            BottlesErrors.ProducerTooLong,
            Add(
                    Metaxa with
                    {
                        Producer = new string('x', 101),
                        AgeInYears = 0,
                        PrivateNote = new string('x', 1001),
                    }
                )
                .Failed()
        );

    [Fact]
    public void A_Bottle_has_every_detail_of_its_draft()
    {
        var home = CabinetId.NewRandom();

        var bottle = Bottle.Add(home, addedByAMember: true, Metaxa, storedPhotos: []).Succeeded();

        Assert.Equal(home, bottle.Cabinet);
        AssertHasTheDetailsOf(Metaxa, bottle);
    }

    [Fact]
    public void Texts_at_their_longest_are_kept()
    {
        var longest = Metaxa with
        {
            Name = new string('n', 100),
            Producer = new string('p', 100),
            Style = new string('s', 60),
            Region = new string('r', 60),
            PrivateNote = new string('o', 1000),
            Texts =
            [
                Texts(
                    "de",
                    description: new string('d', 2000),
                    nose: new string('a', 500),
                    palate: new string('b', 500),
                    finish: new string('c', 500)
                ),
            ],
        };

        AssertHasTheDetailsOf(longest, Add(longest).Succeeded());
    }

    [Theory]
    [InlineData(1, 0, 1)]
    [InlineData(100, 100, 10_000)]
    [InlineData(18, 45.8, 50)]
    public void Numbers_at_the_edges_of_their_range_are_kept(int age, double alcohol, int volume)
    {
        var edge = Metaxa with
        {
            AgeInYears = age,
            AlcoholByVolume = (decimal)alcohol,
            VolumeInMillilitres = volume,
        };

        AssertHasTheDetailsOf(edge, Add(edge).Succeeded());
    }

    [Fact]
    public void Surrounding_spaces_are_dropped_and_blank_details_left_empty()
    {
        var bottle = Add(
                new BottleDraft
                {
                    Name = "  Talisker 10 ",
                    SpiritCategory = SpiritCategory.Whisky,
                    Producer = "   ",
                    Style = " Single Malt ",
                    Country = " gb ",
                    Region = "",
                    PrivateNote = "\n",
                    Texts = [Texts("de", description: " Rauchig ", nose: "  ", finish: "Lang ")],
                }
            )
            .Succeeded();

        AssertHasTheDetailsOf(
            new BottleDraft
            {
                Name = "Talisker 10",
                SpiritCategory = SpiritCategory.Whisky,
                Style = "Single Malt",
                Country = "GB",
                Texts = [Texts("de", description: "Rauchig", finish: "Lang")],
            },
            bottle
        );
    }

    [Fact]
    public void Texts_in_a_further_language_come_after_empty_ones_in_the_Source_Language()
    {
        var bottle = Add(Metaxa with { Texts = [Texts("en-gb", description: "Greek brandy.")] })
            .Succeeded();

        Assert.Equal([Texts("de"), Texts("en-GB", description: "Greek brandy.")], TextsOf(bottle));
    }

    [Fact]
    public void A_correction_replaces_every_detail()
    {
        var bottle = Add(Metaxa).Succeeded();
        var correction = new BottleDraft
        {
            Name = "Metaxa Private Reserve",
            Producer = "Metaxa S.A.",
            SpiritCategory = SpiritCategory.Other,
            Country = "CY",
            AgeInYears = 30,
            AlcoholByVolume = 40m,
            VolumeInMillilitres = 500,
            PrivateNote = "Aus Zypern mitgebracht.",
            Texts = [Texts("de", nose: "Rosinen", finish: "Eiche")],
        };

        bottle
            .Change(new BottleChanges { Draft = correction }, movedByAMemberOfTheTarget: false)
            .Succeeded();

        AssertHasTheDetailsOf(correction, bottle);
    }

    [Fact]
    public void A_correction_keeps_the_texts_in_languages_it_does_not_mention()
    {
        var bottle = Add(Metaxa with { Texts = [Texts("de"), Texts("en", description: "Brandy.")] })
            .Succeeded();

        bottle
            .Change(
                new BottleChanges
                {
                    Draft = Metaxa with
                    {
                        Texts = [Texts("de", description: "Griechisch."), Texts("fr")],
                    },
                },
                movedByAMemberOfTheTarget: false
            )
            .Succeeded();

        Assert.Equal(
            [
                Texts("de", description: "Griechisch."),
                Texts("en", description: "Brandy."),
                Texts("fr"),
            ],
            TextsOf(bottle)
        );
    }

    private static void AssertHasTheDetailsOf(BottleDraft expected, Bottle bottle) =>
        Assert.Equivalent(
            expected,
            new BottleDraft
            {
                Name = bottle.Name,
                Producer = bottle.Producer,
                SpiritCategory = bottle.SpiritCategory,
                Style = bottle.Style,
                Country = bottle.Country?.Value,
                Region = bottle.Region,
                AgeInYears = bottle.AgeInYears,
                AlcoholByVolume = bottle.AlcoholByVolume,
                VolumeInMillilitres = bottle.VolumeInMillilitres,
                PrivateNote = bottle.PrivateNote,
                Texts = [.. TextsOf(bottle)],
            },
            strict: true
        );

    private static IEnumerable<LanguageTexts> TextsOf(Bottle bottle) =>
        bottle.Texts.Select(texts => texts.ToLanguageTexts());

    private static LanguageTexts Texts(
        string language,
        string? description = null,
        string? nose = null,
        string? palate = null,
        string? finish = null
    ) => new(language, description, nose, palate, finish);

    private static Result<Bottle> Add(BottleDraft draft) =>
        Bottle.Add(CabinetId.NewRandom(), addedByAMember: true, draft, storedPhotos: []);
}
