namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LabelFactsTests
{
    [Fact]
    public void Facts_are_taken_as_a_Bottle_would_save_them()
    {
        var typed = new LabelFacts(" Metaxa ")
        {
            Producer = " Metaxa ",
            Style = " ",
            Region = " Attika ",
            Country = " gr ",
            AgeInYears = 12,
            AlcoholByVolume = 40.5m,
        };

        Assert.False(typed.AsSaved().IsFailure(out _, out var saved));

        Assert.Equal(
            new LabelFacts("Metaxa")
            {
                Producer = "Metaxa",
                Region = "Attika",
                Country = "GR",
                AgeInYears = 12,
                AlcoholByVolume = 40.5m,
            },
            saved
        );
    }

    [Theory]
    [InlineData(0, 0, 0, 0, false)]
    [InlineData(100, 100, 60, 60, true)]
    [InlineData(101, 0, 0, 0, false)]
    [InlineData(1, 101, 0, 0, false)]
    [InlineData(1, 0, 61, 0, false)]
    [InlineData(1, 0, 0, 61, false)]
    public void A_name_or_text_of_a_length_no_Bottle_takes_is_refused(
        int name,
        int producer,
        int style,
        int region,
        bool taken
    )
    {
        var typed = new LabelFacts(new string('a', name))
        {
            Producer = new string('a', producer),
            Style = new string('a', style),
            Region = new string('a', region),
        };

        Assert.Equal(taken, typed.AsSaved().IsSuccess);
    }

    [Theory]
    [InlineData("XX", null, null, "autofill.value-invalid")]
    [InlineData(null, 0, null, "autofill.value-invalid")]
    [InlineData(null, 101, null, "autofill.value-invalid")]
    [InlineData(null, null, -0.1, "autofill.value-invalid")]
    [InlineData(null, null, 100.1, "autofill.value-invalid")]
    [InlineData(null, null, 40.55, "autofill.value-invalid")]
    [InlineData(null, 1, 0.0, null)]
    [InlineData(null, 100, 100.0, null)]
    public void A_value_no_Bottle_takes_is_refused(
        string? country,
        int? ageInYears,
        double? alcoholByVolume,
        string? code
    )
    {
        var typed = new LabelFacts("Metaxa")
        {
            Country = country,
            AgeInYears = ageInYears,
            AlcoholByVolume = (decimal?)alcoholByVolume,
        };

        var refusal = typed.AsSaved().IsFailure(out var refused, out _) ? refused.Code : null;

        Assert.Equal(code, refusal);
    }
}
