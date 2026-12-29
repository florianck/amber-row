namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class TastingListTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);
    private readonly TastingClub tastingClub = new(host);
    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task The_Tastings_of_a_Cabinet_are_listed_newest_first_with_photos_while_the_Bottle_is_there()
    {
        var office = await club.CreateCabinet(florian, "Büro");
        var strong = await tastingClub.Add(home, TastingClub.Whisky("Ardbeg", 57m));
        var mild = await tastingClub.Add(home, TastingClub.Whisky("Balvenie", 40m));
        var photo = await tastingClub.GivePhoto(mild);
        var older = (await tastingClub.LineUp(home, strong, mild)).Succeeded();
        host.Clock.Advance(TimeSpan.FromHours(1));
        var newer = (await tastingClub.LineUp(home, strong, mild)).Succeeded();

        var listed = (await List(home)).Succeeded();

        Assert.Equal([newer.Id, older.Id], listed.Select(tasting => tasting.Id));
        var first = listed[0];
        Assert.Equal(("Samstagabend", 4), (first.Title, first.Tasters));
        Assert.Equal(host.Clock.GetUtcNow(), first.CreatedAt, TimeSpan.FromMilliseconds(1));
        Assert.Null(first.CompletedAt);
        Assert.Null(first.FavouriteName);
        Assert.Equal(
            [new DramSummary("Balvenie", photo), new DramSummary("Ardbeg", MainPhoto: null)],
            first.Drams
        );
        Assert.Empty((await List(office)).Succeeded());

        await tastingClub.DeleteBottle(mild);

        Assert.Equal(
            new DramSummary("Balvenie", MainPhoto: null),
            (await List(home)).Succeeded()[0].Drams[0]
        );
    }

    [Fact]
    public async Task Only_a_Member_lists_the_Tastings_of_a_Cabinet()
    {
        host.SignIn(niko);

        Assert.Equal(TastingsErrors.NotFound, (await List(home)).Failed());

        await club.Join(florian, home, niko);
        host.SignIn(niko);
        Assert.Empty((await List(home)).Succeeded());
    }

    private Task<Result<IReadOnlyList<TastingSummary>>> List(CabinetId cabinet) =>
        host.Use<Tastings, Result<IReadOnlyList<TastingSummary>>>(tastings =>
            tastings.InCabinet(cabinet, Cancellation)
        );
}
