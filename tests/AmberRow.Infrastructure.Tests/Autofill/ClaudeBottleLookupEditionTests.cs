namespace AmberRow.Infrastructure.Tests.Autofill;

using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Tests.Testing;
using static AmberRow.Infrastructure.Tests.Testing.ArdbegTen;
using static AmberRow.Infrastructure.Tests.Testing.LookupAnswers;

public sealed class ClaudeBottleLookupEditionTests
{
    private const string Shop = "https://www.whisky.de/ardbeg";
    private const string OldPage = "# Ardbeg\n\nABV 40%\n\nNose: peat smoke and lemon.\n";
    private const string CurrentPage = "# Ardbeg 10\n\nABV 46%\n";

    private static readonly LabelFacts NoStrength = Labelled with { AlcoholByVolume = null };

    private readonly BottleLookups lookups = new();

    private FakeMessagesApi Api => lookups.Api;

    [Fact]
    public async Task A_second_round_that_finds_another_strength_takes_back_the_firsts_values()
    {
        Api.Streams(
            Researched(
                Fetching("srvtoolu_1", Url),
                Page("srvtoolu_1", Url, OldPage),
                Fields(Nose())
            )
        );
        Api.Streams(Judged(("nose", 2)));
        Api.Streams(
            Researched(
                Fetching("srvtoolu_2", Shop),
                Page("srvtoolu_2", Shop, CurrentPage),
                Fields()
            )
        );

        var lookup = await lookups.LookUp(NoStrength);

        Assert.Null(lookup.Values.Nose);
    }

    [Fact]
    public async Task No_second_round_asks_for_what_differing_editions_leave_empty()
    {
        Api.Streams(
            Researched(
                Fetching("srvtoolu_1", Url),
                Page("srvtoolu_1", Url, OldPage),
                Fetching("srvtoolu_2", Shop),
                Page("srvtoolu_2", Shop, CurrentPage),
                Fields(Nose())
            )
        );
        Api.Streams(Judged(("nose", 2)));

        var lookup = await lookups.LookUp(NoStrength);

        Assert.Null(lookup.Values.Nose);
        Assert.Equal(2, Api.Requests.Count);
    }
}
