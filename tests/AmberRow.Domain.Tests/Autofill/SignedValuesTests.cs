namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class SignedValuesTests
{
    private static readonly Evidence[] Shop =
    [
        new(Address: "https://proof.example/metaxa", Quote: "Quoted from the shop"),
    ];

    private static readonly DateOnly Today = new(2027, 1, 2);

    [Fact]
    public void Every_looked_up_value_is_signed_as_a_web_Proof()
    {
        var values = new ProvenValues
        {
            Producer = new("Metaxa", Shop),
            Country = new("GR", Shop),
            Region = new("Attika", Shop),
            Style = new("Amber Spirit", Shop),
            AgeInYears = new(Value: 12, Shop),
            AlcoholByVolume = new(40.5m, Shop),
            Description = new("Mild.", Shop),
            Nose = new("Honig", Shop),
            Palate = new("Rosine", Shop),
            Finish = new("Lang", Shop),
        };

        var signed = values.ToSign(Today);

        Assert.Equal(
            [
                (ProvableField.Producer, "Metaxa"),
                (ProvableField.Country, "GR"),
                (ProvableField.Region, "Attika"),
                (ProvableField.Style, "Amber Spirit"),
                (ProvableField.AgeInYears, "12"),
                (ProvableField.AlcoholByVolume, "40.5"),
                (ProvableField.Description, "Mild."),
                (ProvableField.Nose, "Honig"),
                (ProvableField.Palate, "Rosine"),
                (ProvableField.Finish, "Lang"),
            ],
            signed.Select(value => (value.Field, value.Value))
        );
        Assert.All(signed, value =>
        {
            Assert.Equal(ProofKind.Web, value.Proof.Kind);
            Assert.Equal(Today, value.Proof.ReadOn);
            Assert.Equal(Shop, value.Proof.Evidence);
        });
    }

    [Fact]
    public void A_proven_absence_of_an_age_statement_is_signed_without_a_value()
    {
        var values = new ProvenValues { AgeInYears = new(Value: null, Shop) };

        var signed = Assert.Single(values.ToSign(Today));

        Assert.Equal((ProvableField.AgeInYears, null), (signed.Field, signed.Value));
    }

    [Fact]
    public void A_value_whose_evidence_no_Proof_may_hold_is_not_signed()
    {
        var values = new ProvenValues { Producer = new("Metaxa", []) };

        Assert.Empty(values.ToSign(Today));
    }

    [Fact]
    public void Every_value_read_from_the_label_is_signed_with_the_words_read()
    {
        var reading = new LabelReading
        {
            Recognised = true,
            Name = FromLabel("Metaxa 12"),
            Producer = FromLabel("Metaxa"),
            SpiritCategory = new(SpiritCategory.BrandyAndCognac, FieldSource.Label, "Brandy"),
            Style = FromLabel("Amber Spirit"),
            Country = FromLabel("GR"),
            Region = FromLabel("Attika"),
            AgeInYears = new(12, FieldSource.Label, "12"),
            AlcoholByVolume = new(40.5m, FieldSource.Label, "40,5 %"),
            VolumeInMillilitres = new(700, FieldSource.Label, "0,7 l"),
            Description = FromLabel("Mild."),
            Nose = FromLabel("Honig"),
            Palate = FromLabel("Rosine"),
            Finish = FromLabel("Lang"),
        };

        var signed = reading.ProvenByTheLabel();

        Assert.Equal(
            [
                (ProvableField.Name, "Metaxa 12"),
                (ProvableField.Producer, "Metaxa"),
                (ProvableField.SpiritCategory, "BrandyAndCognac"),
                (ProvableField.Style, "Amber Spirit"),
                (ProvableField.Country, "GR"),
                (ProvableField.Region, "Attika"),
                (ProvableField.AgeInYears, "12"),
                (ProvableField.AlcoholByVolume, "40.5"),
                (ProvableField.VolumeInMillilitres, "700"),
                (ProvableField.Description, "Mild."),
                (ProvableField.Nose, "Honig"),
                (ProvableField.Palate, "Rosine"),
                (ProvableField.Finish, "Lang"),
            ],
            signed.Select(value => (value.Field, value.Value))
        );
        Assert.All(signed, value => Assert.Equal(ProofKind.Label, value.Proof.Kind));
        Assert.Equal("40,5 %", signed[7].Proof.LabelQuote);
    }

    [Fact]
    public void A_value_from_model_knowledge_is_not_signed()
    {
        var reading = new LabelReading
        {
            Recognised = true,
            Country = new("GR", FieldSource.ModelKnowledge),
        };

        Assert.Empty(reading.ProvenByTheLabel());
    }

    private static Suggested<string> FromLabel(string value) =>
        new(value, FieldSource.Label, value);
}
