namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupJudgementTests
{
    private const string Listed = "https://www.whisky.de/p/x";
    private const string Unlisted = "https://www.some-shop.example/p/x";
    private const string Own = "https://www.birkenthal.example/p/x";

    [Theory]
    [InlineData(SpeakerKind.Producer, Own, true, true)]
    [InlineData(SpeakerKind.Producer, Unlisted, true, false)]
    [InlineData(SpeakerKind.Producer, Listed, true, true)]
    [InlineData(SpeakerKind.Catalogue, Listed, true, false)]
    [InlineData(SpeakerKind.Editorial, Listed, true, true)]
    [InlineData(SpeakerKind.Editorial, Unlisted, true, false)]
    [InlineData(SpeakerKind.Editorial, Own, true, false)]
    [InlineData(SpeakerKind.Reader, Listed, false, false)]
    [InlineData(SpeakerKind.Community, Listed, false, false)]
    [InlineData(SpeakerKind.SecondHand, Listed, false, false)]
    [InlineData(SpeakerKind.Unclear, Listed, false, false)]
    public void Who_speaks_decides_what_the_quote_counts_for(
        SpeakerKind speaker,
        string address,
        bool fact,
        bool taste
    )
    {
        var lookup = new Lookup { Speaker = speaker, Address = address };

        Assert.Equal(fact, lookup.IsProven());
        Assert.All([LookupField.Nose, LookupField.Palate, LookupField.Finish], field =>
            Assert.Equal(taste, (lookup with { Field = field, Value = "Honig" }).IsProven())
        );
    }

    [Theory]
    [InlineData("https://falstaff.com/x", true)]
    [InlineData("https://shop.whisky.de/x", true)]
    [InlineData("https://evilwhisky.de/x", false)]
    [InlineData("https://whisky.de.example/x", false)]
    [InlineData("https://www.whiskybase.com/x", false)]
    [InlineData("https://thebarreltap.com/x", false)]
    public void The_taste_list_takes_a_site_and_its_subdomains_only(string address, bool proven) =>
        Assert.Equal(
            proven,
            new Lookup
            {
                Field = LookupField.Nose,
                Value = "Honig",
                Address = address,
                Speaker = SpeakerKind.Editorial,
            }.IsProven()
        );

    [Theory]
    [InlineData("Metaxa", "https://www.metaxa.com/x", true)]
    [InlineData("Metaxa", "https://shop.metaxa.co.uk/x", true)]
    [InlineData("Metaxa", "https://metaxa-fans.com/x", false)]
    [InlineData("Metaxa", "https://mymetaxa.com/x", false)]
    [InlineData("Metaxa", "https://metaxa.fan-blog.com/x", false)]
    [InlineData("Säntis Malt", "https://santis-malt.ch/x", true)]
    [InlineData("Säntis Malt", "https://saentismalt.ch/x", true)]
    [InlineData("The Balvenie Distillery", "https://thebalvenie.com/x", true)]
    [InlineData("Destillerie Birkenthal", "https://birkenthal-destillerie.de/x", true)]
    [InlineData("Highland Park", "https://highlandparkwhisky.com/x", true)]
    [InlineData("Whisky Company", "https://whisky-company.com/x", false)]
    public void A_producers_host_is_named_after_the_producer_as_whole_words(
        string producer,
        string address,
        bool own
    )
    {
        var lookup = new Lookup
        {
            Label = new("Reserve") { Producer = producer },
            Field = LookupField.Nose,
            Value = "Honig",
            Address = address,
            Speaker = SpeakerKind.Producer,
        };

        Assert.Equal(own, lookup.IsProven());
    }

    [Fact]
    public void The_claimed_producer_names_the_producers_host_too()
    {
        var address = "https://jackton.example/x";
        var page = new OpenedPage(
            address,
            FinalAddress: null,
            "x",
            "Nose: honey by Jackton Distillery"
        );
        var check = LookupCheck.Of(
            new("Raer"),
            [
                new Claim(
                    LookupField.Producer,
                    "Jackton Distillery",
                    [new(address, "Jackton Distillery")]
                ),
                new Claim(LookupField.Nose, "Honig", [new(address, "Nose: honey")]),
            ],
            [page]
        );

        var proven = check.Settle(
            check.ForJudge.Select(claim => Lookup.Agreeing(claim, SpeakerKind.Producer))
        );

        Assert.Equal("Honig", Lookup.Given(proven.Nose).Value);
    }

    [Theory]
    [InlineData(LookupField.Producer, "Birkenthal", true)]
    [InlineData(LookupField.Country, "DE", true)]
    [InlineData(LookupField.Region, "Harz", true)]
    [InlineData(LookupField.Style, "Single Malt", false)]
    [InlineData(LookupField.Description, "Ein Malt.", false)]
    public void Wikipedia_counts_for_producer_country_and_region_only(
        LookupField field,
        string value,
        bool proven
    ) =>
        Assert.Equal(
            proven,
            new Lookup
            {
                Field = field,
                Value = value,
                Address = "https://de.wikipedia.org/wiki/X",
                Speaker = SpeakerKind.Editorial,
            }.IsProven()
        );

    [Fact]
    public void A_field_without_a_verdict_is_dropped() =>
        Assert.Equal(new ProvenValues(), new Lookup().Check().Settle([]));

    [Fact]
    public void A_quote_the_judge_names_no_speaker_for_is_unclear()
    {
        var check = new Lookup().Check();

        Assert.Equal(
            new ProvenValues(),
            check.Settle([
                new(
                    LookupField.Region,
                    [],
                    [
                        [0],
                    ]
                ),
            ])
        );
    }

    [Fact]
    public void The_judge_can_drop_keywords_but_never_add_or_reword_one()
    {
        var check = new Lookup { Field = LookupField.Nose, Value = "Honig, Birne, Rauch" }.Check();
        Assert.Equal(["Honig", "Birne", "Rauch"], check.ForJudge[0].Parts);

        var proven = check.Settle([
            new(
                LookupField.Nose,
                [SpeakerKind.Editorial],
                [
                    [0],
                    [1],
                    [0, 7, -1],
                    [0],
                ]
            ),
        ]);

        Assert.Equal("Honig, Rauch", Lookup.Given(proven.Nose).Value);
    }

    [Fact]
    public void A_description_loses_whole_sentences_and_keeps_those_all_of_whose_quotes_count()
    {
        var proven = Description(
            "Gebrannt auf Islay. Gereift in Sherry. Beliebt bei allen.",
            [SpeakerKind.Editorial, SpeakerKind.Catalogue, SpeakerKind.Reader],
            [
                [0, 1],
                [0],
                [1, 2],
            ]
        );

        Assert.Equal("Gebrannt auf Islay. Gereift in Sherry.", proven.Value);
        Assert.Equal(["a", "b"], proven.Evidence.Select(one => one.Quote), StringComparer.Ordinal);
    }

    [Fact]
    public void A_Proof_has_at_most_two_quotes_so_a_sentence_needing_a_third_goes()
    {
        var proven = Description(
            "Gebrannt auf Islay. Gereift in Sherry. Abgefüllt ohne Filter.",
            [SpeakerKind.Editorial, SpeakerKind.Editorial, SpeakerKind.Editorial],
            [
                [0, 1],
                [2],
                [1],
            ]
        );

        Assert.Equal("Gebrannt auf Islay. Abgefüllt ohne Filter.", proven.Value);
        Assert.Equal(2, proven.Evidence.Count);
    }

    [Fact]
    public void A_keyword_list_and_a_fact_keep_at_most_two_quotes()
    {
        var nose = Lookup.Given(
            Settle(
                LookupField.Nose,
                "Honig, Birne, Rauch",
                [SpeakerKind.Editorial, SpeakerKind.Editorial, SpeakerKind.Editorial],
                [
                    [0, 1],
                    [1],
                    [2],
                ]
            ).Nose
        );
        var region = Lookup.Given(
            Settle(
                LookupField.Region,
                "Islay",
                [SpeakerKind.Editorial, SpeakerKind.Editorial, SpeakerKind.Editorial],
                [
                    [0, 1, 2],
                ]
            ).Region
        );

        Assert.Equal(("Honig, Birne", 2), (nose.Value, nose.Evidence.Count));
        Assert.Equal(["a", "b"], region.Evidence.Select(one => one.Quote), StringComparer.Ordinal);
    }

    [Theory]
    [InlineData(LookupField.Producer, 100)]
    [InlineData(LookupField.Style, 60)]
    [InlineData(LookupField.Region, 60)]
    [InlineData(LookupField.Description, 2000)]
    [InlineData(LookupField.Nose, 500)]
    public void A_value_a_Bottle_cannot_hold_is_dropped(LookupField field, int maximum)
    {
        var lookup = new Lookup { Field = field, Speaker = SpeakerKind.Editorial };

        Assert.True((lookup with { Value = new string('a', maximum) }).IsProven());
        Assert.False((lookup with { Value = new string('a', maximum + 1) }).IsProven());
        Assert.False((lookup with { Value = " " }).IsProven());
        Assert.False((lookup with { Value = null }).IsProven());
    }

    [Theory]
    [InlineData(" gb ", "GB")]
    [InlineData("Scotland", null)]
    public void A_country_is_an_assigned_code(string value, string? code) =>
        Assert.Equal(
            code,
            new Lookup { Field = LookupField.Country, Value = value }
                .Settle()
                .Country?.Value
        );

    [Fact]
    public void A_fact_the_label_gave_is_not_looked_up()
    {
        var label = new LabelFacts("Birkenthal")
        {
            AlcoholByVolume = 40,
            Producer = "Birkenthal",
            Style = "Single Malt",
            Country = "DE",
            Region = "Harz",
            AgeInYears = 10,
        };

        Assert.All(
            [
                LookupField.Producer,
                LookupField.Country,
                LookupField.Region,
                LookupField.Style,
                LookupField.AgeInYears,
                LookupField.AlcoholByVolume,
            ],
            field =>
                Assert.Empty(
                    new Lookup
                    {
                        Label = label,
                        Field = field,
                        Value = "40",
                        Quote = "40",
                    }
                        .Check()
                        .ForJudge
                )
        );
    }

    [Fact]
    public void Only_the_first_claim_for_a_field_is_read()
    {
        var claim = new Claim(
            LookupField.Region,
            "Islay",
            [new(Lookup.ShopAddress, "Region: Islay")]
        );

        var check = LookupCheck.Of(
            new("x"),
            [claim, claim with { Value = "Harz" }],
            [new Lookup().Page]
        );

        Assert.Equal(["Islay"], Assert.Single(check.ForJudge).Parts);
    }

    private static Proven<string> Description(
        string value,
        SpeakerKind[] speakers,
        int[][] parts
    ) => Lookup.Given(Settle(LookupField.Description, value, speakers, parts).Description);

    private static ProvenValues Settle(
        LookupField field,
        string value,
        SpeakerKind[] speakers,
        int[][] parts
    )
    {
        var page = new OpenedPage(Listed, FinalAddress: null, "x", "a\nb\nc");
        var check = LookupCheck.Of(
            new("x"),
            [new Claim(field, value, [new(Listed, "a"), new(Listed, "b"), new(Listed, "c")])],
            [page]
        );
        return check.Settle([new(field, speakers, parts)]);
    }
}
