namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupEvidenceTests
{
    private static readonly Lookup Region = new();

    private static OpenedPage PageAt(
        string address,
        string? finalUrl = null,
        string text = "Region: Islay"
    ) => new(address, finalUrl, "Birkenthal", text);

    [Fact]
    public void A_quoted_value_from_an_opened_page_is_proven_with_its_evidence()
    {
        var proven = Lookup.Given(Region.Settle().Region);

        Assert.Equal("Islay", proven.Value);
        Assert.Equal([new Evidence(Lookup.ShopAddress, "Region: Islay")], proven.Evidence);
    }

    [Fact]
    public void The_judge_gets_host_title_heading_and_the_words_around_the_quote()
    {
        var far = new string('x', 400);
        var text =
            $"{far}\n## Product data\nStrength 46 %\nRegion: Islay\n[More](https://x.example/a) casks\n{far}";

        var claim = Assert.Single((Region with { Text = text }).Check().ForJudge);

        var quote = Assert.Single(claim.Quotes);
        Assert.Equal((LookupField.Region, "Islay"), (claim.Field, Assert.Single(claim.Parts)));
        Assert.Equal(
            (Lookup.ShopAddress, "whisky.de", "Birkenthal", "Region: Islay"),
            (quote.Address, quote.Host, quote.Title, quote.Quote)
        );
        Assert.Equal("## Product data", quote.Heading);
        Assert.EndsWith("## Product data Strength 46 %", quote.Before, StringComparison.Ordinal);
        Assert.StartsWith("[More] casks xxx", quote.After, StringComparison.Ordinal);
        Assert.InRange(quote.Before.Length, 250, 300);
        Assert.InRange(quote.After.Length, 250, 300);
    }

    [Theory]
    [InlineData("https://whisky.de/p/birkenthal/?ref=1#top")]
    [InlineData("https://www.WHISKY.de/p/birkenthal")]
    public void The_address_ignores_www_query_fragment_and_trailing_slash(string quoted) =>
        Assert.NotNull(
            (Region with { Address = quoted }).Settle(PageAt(Lookup.ShopAddress)).Region
        );

    [Fact]
    public void The_address_a_page_redirected_to_counts_as_much_as_the_asked_one()
    {
        var page = PageAt("https://short.example/x", Lookup.ShopAddress);

        Assert.NotNull(Region.Settle(page).Region);
        Assert.NotNull((Region with { Address = "https://short.example/x" }).Settle(page).Region);
    }

    [Theory]
    [InlineData("https://www.whisky.de/p/other", "Region: Islay")]
    [InlineData(Lookup.ShopAddress, "404 Not Found")]
    [InlineData(Lookup.ShopAddress, "")]
    public void A_page_not_opened_an_error_page_or_an_empty_page_proves_nothing(
        string address,
        string text
    ) => Assert.Null(Region.Settle(PageAt(address, text: text)).Region);

    [Theory]
    [InlineData("http://www.whisky.de/p/birkenthal")]
    [InlineData("www.whisky.de/p/birkenthal")]
    [InlineData("not a url")]
    public void Only_an_https_address_is_evidence(string address) =>
        Assert.False((Region with { Address = address }).IsProven());

    [Fact]
    public void An_address_longer_than_2000_characters_is_no_evidence()
    {
        var longest = "https://whisky.de/" + new string('a', 2000 - 18);

        Assert.True((Region with { Address = longest }).IsProven());
        Assert.False((Region with { Address = longest + "a" }).IsProven());
    }

    [Theory]
    [InlineData("https://www.ebay.de/itm/1")]
    [InlineData("https://shop.amazon.co.uk/x")]
    [InlineData("https://reddit.com/r/whisky")]
    public void A_blocked_site_never_counts(string address) =>
        Assert.False(
            (Region with { Address = address, Speaker = SpeakerKind.Producer }).IsProven()
        );

    [Theory]
    [InlineData("Aged  in “Oak” – 12 years", "aged in oak - 12 years")]
    [InlineData("Nose : **honey** and pear", "Nose: honey and pear")]
    [InlineData(
        "matured in [sherry casks](https://x.example) only",
        "matured in sherry casks only"
    )]
    [InlineData("ﬁnest barley , grown here", "finest barley, grown here")]
    [InlineData("the island...of Islay", "island…of Islay")]
    public void Changed_typography_is_still_the_same_quote(string onPage, string quote) =>
        Assert.True((Region with { Text = onPage, Quote = quote }).IsProven());

    [Theory]
    [InlineData("matured in sherry casks", "matured in port casks")]
    [InlineData(
        "matured in sherry casks on the island of Islay",
        "matured in sherry casks ... Islay"
    )]
    [InlineData(
        "matured in sherry casks on the island of Islay",
        "matured in sherry casks … Islay"
    )]
    [InlineData("Islay whiskies are peated", "Islay whisk")]
    [InlineData("the Islays", "slays")]
    [InlineData("Region: Islay", " “ ” ")]
    public void A_changed_word_an_ellipsis_or_a_part_of_a_word_is_refused(
        string onPage,
        string quote
    ) => Assert.False((Region with { Text = onPage, Quote = quote }).IsProven());

    [Fact]
    public void A_later_whole_word_occurrence_proves_the_quote_and_gives_its_context()
    {
        var text = "Islayan\n## Data\nIslay";

        var quote = (Region with { Text = text, Quote = "Islay" }).Check().ForJudge[0].Quotes[0];

        Assert.Equal("## Data", quote.Heading);
    }

    [Fact]
    public void Emoji_and_broken_characters_on_a_page_do_not_stop_the_check()
    {
        var emoji = string.Concat(Enumerable.Repeat("\U0001F943", 60));

        Assert.True(
            (Region with { Text = $"\uFFFF {emoji} x{emoji}\nRegion: Islay {emoji}" }).IsProven()
        );
    }

    [Fact]
    public void A_quote_that_stands_only_in_the_title_or_the_front_matter_is_refused()
    {
        Assert.False((Region with { Quote = "Birkenthal", Text = "Region: Islay" }).IsProven());
        Assert.False(
            (
                Region with
                {
                    Text = "---\ntitle: x\ndescription: Region: Islay\n---\n# Birkenthal",
                }
            ).IsProven()
        );
        Assert.True((Region with { Text = "---\ntitle: x\n---\nRegion: Islay" }).IsProven());
        Assert.True((Region with { Text = "---\nRegion: Islay\n\nmore" }).IsProven());
    }

    [Theory]
    [InlineData("matured*in*sherry", "matured in sherry")]
    [InlineData("matured](https://x.example)in sherry", "matured in sherry")]
    [InlineData("matured\nin\tsherry", "matured in sherry")]
    [InlineData("It is 12. Nothing else", "It is 12")]
    [InlineData("It is 12, they say", "It is 12")]
    [InlineData("It is 12.", "It is 12")]
    [InlineData("(Islay)whisky", "(Islay)")]
    [InlineData("the\u00a0Islay(single)", "Islay(")]
    public void A_quote_ends_where_a_word_or_number_ends(string onPage, string quote) =>
        Assert.True((Region with { Text = onPage, Quote = quote }).IsProven());

    [Theory]
    [InlineData("It is 12.5 strong", "It is 12")]
    [InlineData("It is 12,5", "It is 12")]
    public void A_quote_does_not_cut_a_number(string onPage, string quote) =>
        Assert.False((Region with { Text = onPage, Quote = quote }).IsProven());

    [Fact]
    public void A_page_asked_for_without_https_still_counts() =>
        Assert.NotNull(Region.Settle(PageAt("http://whisky.de/p/birkenthal")).Region);

    [Fact]
    public void A_claim_without_a_value_or_without_a_holding_quote_is_not_judged()
    {
        Assert.Empty((Region with { Value = " " }).Check().ForJudge);
        Assert.Empty(
            (Region with { Quote = "Region: Harz", Text = "Region: Islay" }).Check().ForJudge
        );
    }

    [Fact]
    public void A_quote_has_at_most_40_words_and_400_characters()
    {
        var forty = string.Join(' ', Enumerable.Repeat("cask", 40));
        var long400 = new string('a', 400);

        Assert.True((Region with { Quote = forty }).IsProven());
        Assert.False((Region with { Quote = forty + " cask" }).IsProven());
        Assert.True((Region with { Quote = long400 }).IsProven());
        Assert.False((Region with { Quote = long400 + "a" }).IsProven());
    }

    [Theory]
    [InlineData("Customer reviews\n\nRegion: Islay")]
    [InlineData("Kundenbewertung von Jens vom 14.12.2023\nRegion: Islay")]
    [InlineData("verified purchase\nRegion: Islay")]
    [InlineData("This user scored this whisky 85 points\nRegion: Islay")]
    [InlineData("Region: Islay\nDid you like it? 3 people found this review helpful")]
    [InlineData("Region: Islay\n5 Kunden fanden diese Bewertung hilfreich")]
    public void Reader_text_is_rejected_even_on_the_producers_site(string text) =>
        Assert.False(
            (
                Region with
                {
                    Address = "https://birkenthal.example/10",
                    Speaker = SpeakerKind.Producer,
                    Text = text,
                }
            ).IsProven()
        );

    [Fact]
    public void A_readers_header_ends_at_the_next_heading_and_after_1500_characters()
    {
        Assert.True(
            (
                Region with
                {
                    Text = "Customer reviews\nNice.\n## Product data\nRegion: Islay",
                }
            ).IsProven()
        );
        Assert.True(
            (
                Region with
                {
                    Text = $"Customer reviews\n{new string('x', 1500)}\nRegion: Islay",
                }
            ).IsProven()
        );
    }
}
