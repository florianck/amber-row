namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupEditionTests
{
    private const string Old = "https://www.whisky.de/p/old";
    private const string Current = "https://www.whisky.de/p/current";
    private const string Name = "Birkenthal Old Deer Classic";

    private static readonly OpenedPage OldBottling = Page(
        Old,
        "# Birkenthal Old Deer\n\nDistillery: Birkenthal\nABV 40%\nNose: honey\nAged 5 years in oak.\n"
    );

    private static readonly Claim[] FromTheOldBottling =
    [
        From(LookupField.Producer, "Birkenthal", "Distillery: Birkenthal"),
        From(LookupField.AlcoholByVolume, "40", "ABV 40%"),
        From(LookupField.AgeInYears, "5", "Aged 5 years in oak."),
        From(LookupField.Description, "Fünf Jahre in Eiche gereift.", "Aged 5 years in oak."),
        From(LookupField.Nose, "Honig", "Nose: honey"),
        From(LookupField.Palate, "Honig", "Nose: honey"),
        From(LookupField.Finish, "Honig", "Nose: honey"),
    ];

    [Fact]
    public void Pages_of_different_strengths_leave_only_what_no_edition_changes()
    {
        var values = Settle(
            FromTheOldBottling,
            OldBottling,
            Page(Current, $"# {Name}\n\nABV 46%\n")
        );

        Assert.Equal("Birkenthal", values.Producer?.Value);
        Assert.Null(values.AlcoholByVolume);
        Assert.Null(values.AgeInYears);
        Assert.Null(values.Description);
        Assert.Null(values.Nose);
        Assert.Null(values.Palate);
        Assert.Null(values.Finish);
    }

    [Theory]
    [InlineData("46 % vol")]
    [InlineData("ABV 46.0%")]
    [InlineData("46,0 % Vol.")]
    [InlineData("no strength stated")]
    public void One_strength_written_in_any_way_and_pages_without_one_agree(string other)
    {
        var values = Settle(
            [From(LookupField.AlcoholByVolume, "46", "ABV 46%", Current), Honey(Current)],
            Page(Current, $"# {Name}\n\nABV 46%\nNose: honey\n"),
            Page(Old, $"# {Name}\n\n{other}\n")
        );

        Assert.Equal(46m, values.AlcoholByVolume?.Value);
        Assert.NotNull(values.Nose);
    }

    [Fact]
    public void A_page_listing_several_strengths_cannot_say_which_is_the_Bottles()
    {
        var values = Settle(
            [From(LookupField.AlcoholByVolume, "46", "ABV 46%", Current), Honey(Current)],
            Page(
                Current,
                $"# {Name}\n\n{Name} 70 cl, ABV 46%\n{Name} 50 cl, ABV 58%\nNose: honey\n"
            )
        );

        Assert.Null(values.AlcoholByVolume);
        Assert.NotNull(values.Nose);
    }

    [Theory]
    [InlineData("46", true)]
    [InlineData("58", false)]
    public void The_one_strength_all_pages_share_is_the_Bottles(string claimed, bool proven)
    {
        var values = Settle(
            [From(LookupField.AlcoholByVolume, claimed, $"ABV {claimed}%", Current)],
            Page(Current, $"# {Name}\n\n{Name}, ABV 46%\n{Name}, ABV 58%\n"),
            Page(Old, $"# {Name}\n\nABV 46%\n")
        );

        Assert.Equal(proven, values.AlcoholByVolume is not null);
    }

    [Fact]
    public void A_page_about_another_bottle_that_nothing_is_quoted_from_does_not_count()
    {
        var values = Settle(
            [From(LookupField.AlcoholByVolume, "46", "ABV 46%", Current), Honey(Current)],
            Page(Current, $"# {Name}\n\nABV 46%\nNose: honey\n"),
            Page(Old, "# Birkenthal Old Bear\n\nABV 40%\n")
        );

        Assert.Equal(46m, values.AlcoholByVolume?.Value);
        Assert.NotNull(values.Nose);
    }

    [Fact]
    public void A_page_quoted_in_an_earlier_round_still_counts()
    {
        var check = LookupCheck.Of(
            new(Name),
            [],
            [OldBottling, Page(Current, $"# {Name}\n\nABV 46%\n")],
            FromTheOldBottling
        );

        Assert.True(check.Settle([]).EditionsDisagree);
    }

    [Fact]
    public void A_quoted_page_without_the_full_name_is_read_beside_its_first_word()
    {
        var values = Settle(
            [Honey(Old)],
            Page(Old, "Another bottle: 58% vol\n\nBirkenthal: 40% vol\nNose: honey\n"),
            Page(Current, $"# {Name}\n\nABV 58%\n")
        );

        Assert.Null(values.Nose);
    }

    private static OpenedPage Page(string address, string text) =>
        new(address, address, "Birkenthal", text);

    private static Claim From(
        LookupField field,
        string value,
        string quote,
        string address = Old
    ) => new(field, value, [new Evidence(address, quote)]);

    private static Claim Honey(string address) =>
        From(LookupField.Nose, "Honig", "Nose: honey", address);

    private static ProvenValues Settle(Claim[] claims, params OpenedPage[] pages)
    {
        var check = LookupCheck.Of(new(Name), claims, pages);
        return check.Settle(
            check.ForJudge.Select(claim => Lookup.Agreeing(claim, SpeakerKind.Editorial))
        );
    }
}
