namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class ProvenValuesEditionTests
{
    private static readonly ProvenValues First = new()
    {
        Producer = Of("Birkenthal"),
        Country = Of("DE"),
        Region = Of("Schwarzwald"),
        Style = Of("Single Malt"),
        AgeInYears = new Proven<int?>(5, []),
        AlcoholByVolume = new Proven<decimal>(40, []),
    };

    private static readonly ProvenValues Later = new()
    {
        AgeInYears = new Proven<int?>(10, []),
        AlcoholByVolume = new Proven<decimal>(46, []),
    };

    [Fact]
    public void A_disagreement_in_either_round_keeps_only_what_no_edition_changes()
    {
        var disagreeing = First.WithoutEditionValues();

        Assert.True(disagreeing.EditionsDisagree);
        Assert.Equal(disagreeing, First.CompletedBy(new() { EditionsDisagree = true }));
        Assert.Equal(disagreeing, disagreeing.CompletedBy(Later));
        Assert.Equal(
            ["Birkenthal", "DE", "Schwarzwald", "Single Malt"],
            new[]
            {
                disagreeing.Producer,
                disagreeing.Country,
                disagreeing.Region,
                disagreeing.Style,
            }.Select(value => value?.Value),
            StringComparer.Ordinal
        );
        Assert.Null(disagreeing.AgeInYears);
        Assert.Null(disagreeing.AlcoholByVolume);
    }

    [Fact]
    public void A_later_round_fills_only_what_the_earlier_one_left_open()
    {
        Assert.Equal(First, First.CompletedBy(Later));
        var filled = new ProvenValues().CompletedBy(Later);
        Assert.Equal(10, filled.AgeInYears?.Value);
        Assert.Equal(46m, filled.AlcoholByVolume?.Value);
    }

    [Theory]
    [InlineData(LookupField.Producer, false, false)]
    [InlineData(LookupField.Nose, false, true)]
    [InlineData(LookupField.Nose, true, false)]
    [InlineData(LookupField.Description, true, false)]
    public void Only_an_open_field_that_can_still_be_filled_is_asked_for(
        LookupField field,
        bool disagree,
        bool wanted
    ) => Assert.Equal(wanted, (First with { EditionsDisagree = disagree }).IsWorthAskingFor(field));

    [Theory]
    [InlineData(LookupField.Country)]
    [InlineData(LookupField.Region)]
    [InlineData(LookupField.Style)]
    [InlineData(LookupField.Producer)]
    public void A_fact_of_every_edition_is_still_asked_for_when_they_disagree(LookupField field) =>
        Assert.True(new ProvenValues { EditionsDisagree = true }.IsWorthAskingFor(field));

    private static Proven<string> Of(string value) => new(value, []);
}
