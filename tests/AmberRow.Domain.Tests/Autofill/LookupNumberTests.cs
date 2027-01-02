namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupNumberTests
{
    private static Lookup Age(string? value, string quote) =>
        new()
        {
            Field = LookupField.AgeInYears,
            Value = value,
            Quote = quote,
        };

    private static Lookup Strength(string value, string quote) =>
        new()
        {
            Field = LookupField.AlcoholByVolume,
            Value = value,
            Quote = quote,
        };

    [Theory]
    [InlineData("12", "Age: 12 Year Old")]
    [InlineData("12 Years", "aged twelve years")]
    [InlineData("12", "Zwölf Jahre im Fass")]
    [InlineData("10", "Unser Zehnjähriger Brand")]
    [InlineData("12", "12.0 years")]
    public void An_age_the_quote_shows_is_proven_as_a_number(string value, string quote) =>
        Assert.Equal(
            int.Parse(value.Split(' ')[0], System.Globalization.CultureInfo.InvariantCulture),
            Lookup.Given(Age(value, quote).Settle().AgeInYears).Value
        );

    [Theory]
    [InlineData("12", "Bottle 112 of 500")]
    [InlineData("12", "12,5 years")]
    [InlineData("12", "only 2 years")]
    [InlineData("6", "sixteen years")]
    [InlineData("12", "many years")]
    [InlineData("old", "many years")]
    [InlineData("0", "0 years")]
    [InlineData("101", "101 years")]
    [InlineData("99999999999", "99999999999 years")]
    public void An_age_the_quote_does_not_show_or_a_Bottle_cannot_hold_is_dropped(
        string value,
        string quote
    ) => Assert.Null(Age(value, quote).Settle().AgeInYears);

    [Fact]
    public void An_age_of_100_years_is_the_most() =>
        Assert.Equal(100, Lookup.Given(Age("100", "100 years").Settle().AgeInYears).Value);

    [Fact]
    public void No_age_statement_is_proven_by_a_quote_without_an_age()
    {
        var proven = Age(value: null, "Birkenthal Reserve, 0.7 l").Settle().AgeInYears;

        Assert.NotNull(proven);
        Assert.Null(proven.Value);
    }

    [Theory]
    [InlineData("Birkenthal 12 Jahre")]
    [InlineData("aged 12 years")]
    [InlineData("12-year-old rum")]
    [InlineData("12 YO")]
    [InlineData("aged for 12 summers")]
    [InlineData("Zwölfjähriger Rum")]
    public void No_age_statement_is_refused_if_the_quote_contains_an_age(string quote) =>
        Assert.Null(Age(value: null, quote).Settle().AgeInYears);

    [Fact]
    public void No_age_statement_is_refused_if_the_label_gave_an_age() =>
        Assert.Null(
            (
                Age(value: null, "Birkenthal Reserve") with
                {
                    Label = new("Birkenthal") { AgeInYears = 10 },
                }
            )
                .Settle()
                .AgeInYears
        );

    [Theory]
    [InlineData("46", "Strength 46.0 % Vol.", 46.0)]
    [InlineData("46,0 %", "ABV 46%", 46.0)]
    [InlineData("48.7", "48,7 % vol", 48.7)]
    [InlineData("100", "100 % vol", 100.0)]
    public void A_strength_the_quote_shows_is_proven(string value, string quote, double strength) =>
        Assert.Equal(
            (decimal)strength,
            Lookup.Given(Strength(value, quote).Settle().AlcoholByVolume).Value
        );

    [Theory]
    [InlineData("46", "ABV 46.3%")]
    [InlineData("46", "ABV 146%")]
    [InlineData("46.25", "ABV 46.25%")]
    [InlineData("101", "ABV 101%")]
    [InlineData("0", "ABV 0%")]
    [InlineData("strong", "very strong")]
    public void A_strength_the_quote_does_not_show_or_a_Bottle_cannot_hold_is_dropped(
        string value,
        string quote
    ) => Assert.Null(Strength(value, quote).Settle().AlcoholByVolume);

    [Theory]
    [InlineData("Distilled in 1998 on Islay.", "Birkenthal 10", true)]
    [InlineData("Matured for 10 years on Islay.", "Birkenthal 10", true)]
    [InlineData("Matured for 8 years on Islay.", "Birkenthal 10", false)]
    public void A_number_in_a_description_must_be_in_an_accepted_quote_or_the_name(
        string value,
        string name,
        bool proven
    ) =>
        Assert.Equal(
            proven,
            new Lookup
            {
                Label = new(name),
                Field = LookupField.Description,
                Value = value,
                Quote = "distilled in 1998 on Islay",
            }.IsProven()
        );

    [Theory]
    [InlineData("Alkohol: 43 % vol", false)]
    [InlineData("ABV 43%", false)]
    [InlineData("43% Vol.", false)]
    [InlineData("Alkohol: 40 % vol", true)]
    [InlineData("Alkohol: 40,0 % vol", true)]
    [InlineData("100 % Agave, save 15%", true)]
    [InlineData("no strength here", true)]
    [InlineData("Gift ideas: Birkenthal 10, Winter Sale Up to 50% off", true)]
    [InlineData("Birkenthal 10: Save 20% today", true)]
    [InlineData("[Birkenthal 10](https://maps.example/%D0%91%D0%90)", true)]
    [InlineData("![Birkenthal 10](https://cdn.example/assets%2Fd91%2Fbottle)", true)]
    [InlineData("Birkenthal 10 jetzt mit 25 % Rabatt", true)]
    [InlineData("We sell alcohol to people over 18 only", true)]
    public void A_page_that_states_only_other_strengths_proves_nothing_not_even_taste(
        string data,
        bool proven
    ) => Assert.Equal(proven, Nose($"# Birkenthal 10\n{data}\nNose: honey").IsProven());

    [Theory]
    [InlineData(
        "# Birkenthal 10\nABV 40%\nNose: honey\n## Customers also bought\nOther Gin, 47 % vol",
        true
    )]
    [InlineData(
        "# Birkenthal 10\nABV 43%\nNose: honey\n## Customers also bought\nOther Gin, 40 % vol",
        false
    )]
    [InlineData("Banner: Other Rum 57% vol\n# Birkenthal 10\nABV 40%\nNose: honey", true)]
    [InlineData("# Birkenthal 10 40%\nNose: honey", true)]
    [InlineData("# Birkenthal 10 43%\nNose: honey", false)]
    [InlineData("# Birkenthal Ten\nABV 43%\nNose: honey", false)]
    [InlineData("# Some product\nABV 43%\nNose: honey", false)]
    public void The_strength_is_decided_from_the_Bottles_own_data(string text, bool proven) =>
        Assert.Equal(proven, Nose(text).IsProven());

    [Theory]
    [InlineData("3", "three/drei")]
    [InlineData("4", "four/vier")]
    [InlineData("5", "five/fünf")]
    [InlineData("6", "six/sechs")]
    [InlineData("7", "seven/sieben")]
    [InlineData("8", "eight/acht")]
    [InlineData("10", "ten/zehn")]
    [InlineData("12", "twelve/zwölf")]
    [InlineData("14", "fourteen/vierzehn")]
    [InlineData("15", "fifteen/fünfzehn")]
    [InlineData("16", "sixteen/sechzehn")]
    [InlineData("18", "eighteen/achtzehn")]
    [InlineData("21", "twenty-one/einundzwanzig")]
    [InlineData("25", "twenty five/fünfundzwanzig")]
    [InlineData("30", "thirty/dreißig")]
    public void An_age_may_be_written_as_a_word(string value, string words) =>
        Assert.All(words.Split('/'), word =>
            Assert.NotNull(Age(value, $"{word} years").Settle().AgeInYears)
        );

    [Theory]
    [InlineData("3")]
    [InlineData("4")]
    [InlineData("5")]
    [InlineData("6")]
    [InlineData("7")]
    [InlineData("8")]
    [InlineData("10")]
    [InlineData("12")]
    [InlineData("14")]
    [InlineData("15")]
    [InlineData("16")]
    [InlineData("18")]
    [InlineData("21")]
    [InlineData("25")]
    [InlineData("30")]
    public void Only_the_word_for_the_number_shows_it(string value) =>
        Assert.Null(Age(value, "many years").Settle().AgeInYears);

    [Fact]
    public void An_age_of_one_year_is_the_least() =>
        Assert.Equal(1, Lookup.Given(Age("1", "1 year").Settle().AgeInYears).Value);

    [Fact]
    public void A_word_does_not_show_a_broken_strength() =>
        Assert.Null(Strength("12.5", "twelve").Settle().AlcoholByVolume);

    [Fact]
    public void The_judge_gets_one_empty_part_to_say_that_there_is_no_age_statement() =>
        Assert.Equal(
            [""],
            Age(value: null, "Birkenthal Reserve").Check().ForJudge[0].Parts,
            StringComparer.Ordinal
        );

    [Theory]
    [InlineData("# Birkenthal 10\nABV 40%\nNose: honey\n## More\nBirkenthal 18\nABV 43%", false)]
    [InlineData("# Birkenthal 10 15%\nNose: honey", false)]
    [InlineData("# Birkenthal 10 96%\nNose: honey", false)]
    [InlineData("# Birkenthal 10 14%\nNose: honey", true)]
    [InlineData("# Birkenthal 10 97%\nNose: honey", true)]
    public void A_percentage_beside_the_name_is_a_strength_from_15_to_96(
        string text,
        bool proven
    ) =>
        Assert.Equal(
            proven,
            (Nose(text) with { Label = new("Birkenthal 10") { AlcoholByVolume = 43 } }).IsProven()
        );

    [Fact]
    public void A_strength_in_the_title_counts_as_the_pages_own()
    {
        var nose = Nose("Nose: honey");

        Assert.False(
            nose.Settle(nose.Page with { Title = "Birkenthal 10, 43% vol" }) != new ProvenValues()
        );
    }

    private static Lookup Nose(string text) =>
        new()
        {
            Label = new("Birkenthal 10") { AlcoholByVolume = 40 },
            Field = LookupField.Nose,
            Value = "Honig",
            Quote = "Nose: honey",
            Speaker = SpeakerKind.Producer,
            Address = "https://birkenthal.example/10",
            Text = text,
        };

    [Theory]
    [InlineData("Er hat 48.7 % vol.", "48,7 % vol", "Er hat 48,7 % vol.")]
    [InlineData("Er reifte 2.5 Jahre.", "2.5 years", "Er reifte 2,5 Jahre.")]
    [InlineData("Das ist Batch 3.1 aus Islay.", "Batch 3.1", "Das ist Batch 3.1 aus Islay.")]
    public void A_German_text_writes_a_measure_with_a_decimal_comma(
        string value,
        string quote,
        string written
    )
    {
        var lookup = new Lookup
        {
            Field = LookupField.Description,
            Value = value,
            Quote = quote,
            Speaker = SpeakerKind.Producer,
            Address = "https://www.birkenthal.example/p/x",
        };

        Assert.Equal(written, Lookup.Given(lookup.Settle().Description).Value);
    }
}
