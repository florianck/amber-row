namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingNulCharacterTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private CabinetId home;
    private BottleId aberlour;
    private BottleId oban;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        var florian = await club.RegisterFirstOwner("florian");
        home = await club.CreateCabinet(florian, "Zuhause");
        host.SignIn(florian);
        aberlour = await tastingClub.Add(home, TastingClub.Whisky("Aberlour", 40m));
        oban = await tastingClub.Add(home, TastingClub.Whisky("Oban", 43m));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_title_with_a_NUL_character_is_invalid()
    {
        var lined = await host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.LineUpByHand(
                home,
                new TastingByHand("Sams\0tag", Tasters: 4, [aberlour, oban]),
                TestContext.Current.CancellationToken
            )
        );

        Assert.Equal(TastingsErrors.TitleInvalid, lined.Failed());
    }

    [Theory]
    [InlineData("title")]
    [InlineData("thread")]
    [InlineData("story")]
    [InlineData("nose")]
    public async Task A_suggested_text_with_a_NUL_character_fails_the_suggestion(string broken)
    {
        host.TastingAdvisor.AnswersWith(question =>
        {
            var suggestion = FakeTastingAdvisor.Pouring([.. question.Offered]);
            var dram = suggestion.Drams[0];
            return suggestion with
            {
                Title = broken == "title" ? "A\0b" : suggestion.Title,
                Thread = broken == "thread" ? "A\0b" : suggestion.Thread,
                Drams =
                [
                    dram with
                    {
                        Story = broken == "story" ? "A\0b" : dram.Story,
                        Nose = broken == "nose" ? "A\0b" : dram.Nose,
                    },
                    .. suggestion.Drams.Skip(1),
                ],
            };
        });

        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            (await tastingClub.Suggest(home, count: 2)).Failed()
        );
    }
}
