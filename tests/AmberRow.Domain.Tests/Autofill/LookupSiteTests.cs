namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupSiteTests
{
    [Theory]
    [InlineData("ebay.de ebay.com ebay.co.uk amazon.de amazon.com amazon.co.uk amazon.es")]
    [InlineData(
        "wine-searcher.com pinterest.com facebook.com instagram.com tiktok.com youtube.com"
    )]
    [InlineData("reddit.com quora.com finewineandgoodspirits.com vineshop24.de")]
    public void These_sites_are_blocked(string sites) =>
        Assert.All(sites.Split(' '), site =>
            Assert.False(
                new Lookup
                {
                    Address = $"https://{site}/x",
                    Speaker = SpeakerKind.Producer,
                }.IsProven()
            )
        );

    [Theory]
    [InlineData(
        "whisky.de whisky.com masterofmalt.com thewhiskyexchange.com whic.de finedrams.com"
    )]
    [InlineData(
        "royalmilewhiskies.com whiskyshop.com lochfynewhiskies.com whisky-online.com htfw.com"
    )]
    [InlineData(
        "thewhiskybarrel.com abbeywhisky.com nickollsandperks.com kensingtonwinemarket.com"
    )]
    [InlineData("whisky.fr conalco.de urban-drinks.de rumundco.de alleswhisky.de weinquelle.com")]
    [InlineData(
        "myspirits.eu tastillery.com spirits.land whiskyzone.de delicando.com cognac-expert.com"
    )]
    [InlineData("diffordsguide.com distiller.com tannico.it callmewine.com xtrawine.com vino.com")]
    [InlineData(
        "bernabei.it totalwine.com flaviar.com banneke.com vinello.de vinello.eu falstaff.com"
    )]
    [InlineData("thespiritsbusiness.com thedrinksbusiness.com whiskyadvocate.com whiskynotes.be")]
    [InlineData(
        "whiskyfun.com whiskyexperts.net spirituosen-journal.de about-drinks.com meininger.de"
    )]
    [InlineData(
        "thewhiskeywash.com dramface.com thedramble.com malt-review.com breakingbourbon.com"
    )]
    [InlineData(
        "whiskymag.com scotchwhisky.com insidethecask.com thewhiskywire.com barleymania.com"
    )]
    [InlineData(
        "whiskylady.co scottishgrocer.co.uk therumhowlerblog.com rumporter.com theginisin.com"
    )]
    [InlineData("ginfoundry.com iwsc.net spiritsselection.com thefatrumpirate.com rumwonk.com")]
    [InlineData("thewhiskeyjug.com malts.com osborne.es carlosbrandy.com remy-cointreau.com")]
    [InlineData("pernod-ricard.com suntory.com williamgrant.com sovereignbrands.com")]
    public void These_sites_publish_tasting_notes_of_their_own(string sites) =>
        Assert.All(sites.Split(' '), site =>
            Assert.True(
                new Lookup
                {
                    Field = LookupField.Palate,
                    Value = "Honig",
                    Address = $"https://{site}/x",
                    Speaker = SpeakerKind.Editorial,
                }.IsProven()
            )
        );

    [Theory]
    [InlineData("the and distillery distillers distilling destillerie distillerie brennerei")]
    [InlineData("whisky whiskey single malt cask original edition company grappa reserva reserve")]
    [InlineData("gold black rum gin vodka cognac brandy tequila mezcal liqueur spirits")]
    public void A_producers_host_may_add_words_of_the_trade(string words) =>
        Assert.All(words.Split(' '), word =>
            Assert.True(Owns("Metaxa", $"https://metaxa-{word}.com/x"))
        );

    [Theory]
    [InlineData("Oban", "https://oban.com/x", true)]
    [InlineData("El Dorado", "https://eldorado.com/x", true)]
    [InlineData("Jack Daniel's", "https://jackdaniels.com/x", true)]
    [InlineData("Glen-Moray", "https://glenmoray.com/x", true)]
    [InlineData("Rémy Martin", "https://remymartin.com/x", true)]
    [InlineData("Preuß", "https://preuss.de/x", true)]
    [InlineData("Höhler", "https://hoehler.de/x", true)]
    [InlineData("Brüggen", "https://brueggen.de/x", true)]
    [InlineData("Metaxa", "https://metaxa.com.au/x", true)]
    [InlineData("Metaxa", "https://metaxa.gr/x", true)]
    [InlineData("J B", "https://jb.com/x", false)]
    public void A_producers_host_spells_the_name_without_punctuation(
        string producer,
        string address,
        bool own
    ) => Assert.Equal(own, Owns(producer, address));

    private static bool Owns(string producer, string address) =>
        new Lookup
        {
            Label = new("Reserve") { Producer = producer },
            Field = LookupField.Nose,
            Value = "Honig",
            Address = address,
            Speaker = SpeakerKind.Producer,
        }.IsProven();
}
