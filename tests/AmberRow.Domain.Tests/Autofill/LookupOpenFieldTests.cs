namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupOpenFieldTests
{
    private static readonly IReadOnlyList<Evidence> Proof =
    [
        new("https://ardbeg.com/ten", "Ardbeg"),
    ];

    private static readonly LookupField[] Texts =
    [
        LookupField.Description,
        LookupField.Nose,
        LookupField.Palate,
        LookupField.Finish,
    ];

    private static ProvenValues All(string text) =>
        new()
        {
            Producer = new(text, Proof),
            Country = new(text, Proof),
            Region = new(text, Proof),
            Style = new(text, Proof),
            AgeInYears = new(text.Length, Proof),
            AlcoholByVolume = new(text.Length, Proof),
            Description = new(text, Proof),
            Nose = new(text, Proof),
            Palate = new(text, Proof),
            Finish = new(text, Proof),
        };

    [Fact]
    public void A_bare_name_leaves_every_field_open() =>
        Assert.Equal(Enum.GetValues<LookupField>(), new LabelFacts("Ardbeg Ten").OpenFields);

    [Fact]
    public void What_the_label_states_is_not_open()
    {
        var label = new LabelFacts("Ardbeg Ten")
        {
            AlcoholByVolume = 46,
            Producer = "Ardbeg",
            Style = "Single Malt",
            Country = "GB",
            Region = "Islay",
            AgeInYears = 10,
        };

        Assert.Equal(Texts, label.OpenFields);
    }

    [Fact]
    public void Blank_label_values_stay_open()
    {
        var label = new LabelFacts("Ardbeg Ten")
        {
            Producer = " ",
            Style = "",
            Country = " ",
            Region = "",
        };

        Assert.Equal(Enum.GetValues<LookupField>(), label.OpenFields);
    }

    [Fact]
    public void Nothing_is_had_before_it_is_proven() =>
        Assert.All(Enum.GetValues<LookupField>(), field =>
            Assert.False(new ProvenValues().Has(field))
        );

    [Fact]
    public void Every_proven_field_is_had() =>
        Assert.All(Enum.GetValues<LookupField>(), field => Assert.True(All("a").Has(field)));

    [Fact]
    public void Later_values_fill_the_gaps() =>
        Assert.Equal(All("later"), new ProvenValues().CompletedBy(All("later")));

    [Fact]
    public void Earlier_values_stay() =>
        Assert.Equal(All("first"), All("first").CompletedBy(All("later")));
}
