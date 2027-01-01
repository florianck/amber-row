namespace AmberRow.Application.Tests.Cabinets;

using AmberRow.Application.Autofill;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Menus;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Menus;

public sealed class SharedCabinetTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);

    private OwnerId florian;
    private OwnerId niko;
    private OwnerId anna;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        anna = await club.RegisterInvited(florian, "anna");
        home = await club.CreateCabinet(florian, "Zuhause");
        await club.Join(florian, home, niko);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_second_Member_adds_a_Bottle_and_the_first_sees_it()
    {
        var added = (await club.AddBottle(niko, home, "Talisker 10")).Succeeded();

        Assert.Equal(
            [added.Id],
            (await club.BottlesIn(florian, home)).Succeeded().Select(bottle => bottle.Id)
        );
        host.SignIn(florian);
        Assert.Equal("Talisker 10", (await Find(added.Id)).Succeeded().Name);
    }

    [Fact]
    public async Task A_second_Member_edits_finishes_and_takes_off_the_Menu_a_Bottle_another_Member_added()
    {
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;
        var talisker = (await club.AddBottle(florian, home, "Talisker 10")).Succeeded().Id;

        host.SignIn(niko);
        (
            await Edit(
                lagavulin,
                new BottleChanges
                {
                    Draft = new BottleDraft
                    {
                        Name = "Lagavulin 16 Jahre",
                        SpiritCategory = SpiritCategory.Whisky,
                    },
                }
            )
        ).Succeeded();
        (await Edit(lagavulin, new BottleChanges { Finished = true })).Succeeded();
        (await Edit(talisker, new BottleChanges { OffMenu = true })).Succeeded();

        host.SignIn(florian);
        var edited = (await Find(lagavulin)).Succeeded();
        Assert.Equal(("Lagavulin 16 Jahre", true), (edited.Name, edited.Finished));
        Assert.True((await Find(talisker)).Succeeded().OffMenu);
    }

    [Fact]
    public async Task A_second_Member_adds_a_photo_to_and_deletes_another_Members_Bottle()
    {
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;
        host.SignIn(niko);
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TestPhotos.Jpeg(30, 60), Cancellation)
            )
        ).Succeeded();

        Assert.Equal(
            photo,
            (
                await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                    bottles.AddPhoto(lagavulin, photo, Cancellation)
                )
            )
                .Succeeded()
                .MainPhoto
        );
        (
            await host.Use<Bottles, Result>(bottles => bottles.Delete(lagavulin, Cancellation))
        ).Succeeded();

        Assert.Empty((await club.BottlesIn(florian, home)).Succeeded());
    }

    [Fact]
    public async Task A_Member_moves_a_Bottle_between_any_Cabinets_they_are_a_Member_of()
    {
        var nikos = await club.CreateCabinet(niko, "Büro");
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;

        host.SignIn(niko);
        (await Edit(lagavulin, new BottleChanges { Cabinet = nikos })).Succeeded();

        Assert.Empty((await club.BottlesIn(florian, home)).Succeeded());
        Assert.Equal(
            [lagavulin],
            (await club.BottlesIn(niko, nikos)).Succeeded().Select(bottle => bottle.Id)
        );

        host.SignIn(niko);
        (await Edit(lagavulin, new BottleChanges { Cabinet = home })).Succeeded();
        Assert.Equal(
            [lagavulin],
            (await club.BottlesIn(florian, home)).Succeeded().Select(bottle => bottle.Id)
        );
    }

    [Fact]
    public async Task Moving_a_Bottle_into_a_Cabinet_one_is_not_a_Member_of_is_refused()
    {
        var annas = await club.CreateCabinet(anna, "Keller");
        var lagavulin = (await club.AddBottle(niko, home, "Lagavulin 16")).Succeeded().Id;

        host.SignIn(niko);
        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            (await Edit(lagavulin, new BottleChanges { Cabinet = annas })).Failed()
        );

        Assert.Empty((await club.BottlesIn(anna, annas)).Succeeded());
        Assert.Equal(
            [lagavulin],
            (await club.BottlesIn(niko, home)).Succeeded().Select(bottle => bottle.Id)
        );
    }

    [Fact]
    public async Task A_non_Member_neither_adds_to_nor_finds_nor_changes_the_Bottles_of_a_shared_Cabinet()
    {
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;

        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            (await club.AddBottle(anna, home, "Talisker 10")).Failed()
        );
        host.SignIn(anna);
        Assert.Equal(BottlesErrors.NotFound, (await Find(lagavulin)).Failed());
        Assert.Equal(
            BottlesErrors.NotFound,
            (await Edit(lagavulin, new BottleChanges { Finished = true })).Failed()
        );
        Assert.Equal(
            BottlesErrors.NotFound,
            (
                await host.Use<Bottles, Result>(bottles => bottles.Delete(lagavulin, Cancellation))
            ).Failed()
        );
    }

    [Fact]
    public async Task A_second_Member_renames_the_shared_Cabinet()
    {
        host.SignIn(niko);
        (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Rename(home, new CabinetRename("Clubraum"), Cancellation)
            )
        ).Succeeded();

        Assert.Equal([new CabinetSummary(home, "Clubraum")], await club.CabinetsOf(florian));
    }

    [Fact]
    public async Task A_second_Member_shares_and_prints_the_Menu_under_the_unchanged_Menu_URL()
    {
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;
        host.SignIn(florian);
        var florianLink = (
            await Use<Menus, Result<MenuLink>>(menus => menus.LinkTo(home, Cancellation))
        ).Succeeded();

        host.SignIn(niko);
        var nikoLink = (
            await Use<Menus, Result<MenuLink>>(menus => menus.LinkTo(home, Cancellation))
        ).Succeeded();
        (
            await Use<Menus, Result<PrintedMenuFile>>(menus =>
                menus.PrintWholeMenu(home, Cancellation)
            )
        ).Succeeded();
        (
            await Use<Menus, Result<PrintedMenuFile>>(menus =>
                menus.PrintCoverPage(home, Cancellation)
            )
        ).Succeeded();
        (
            await Use<Menus, Result<PrintedMenuFile>>(menus =>
                menus.PrintMenuPage(lagavulin, Cancellation)
            )
        ).Succeeded();

        Assert.Equal(florianLink.Address, nikoLink.Address);
        Assert.Equal(
            new Uri($"{AmberRowTestHost.PublicBaseUrl}/menu/{home.Value}"),
            nikoLink.Address
        );
    }

    [Fact]
    public async Task A_non_Member_gets_neither_the_Menu_link_nor_any_printed_page()
    {
        var lagavulin = (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded().Id;

        host.SignIn(anna);
        Assert.Equal(
            MenusErrors.NotFound,
            (await Use<Menus, Result<MenuLink>>(menus => menus.LinkTo(home, Cancellation))).Failed()
        );
        Assert.Equal(
            MenusErrors.NotFound,
            (
                await Use<Menus, Result<PrintedMenuFile>>(menus =>
                    menus.PrintWholeMenu(home, Cancellation)
                )
            ).Failed()
        );
        Assert.Equal(
            MenusErrors.NotFound,
            (
                await Use<Menus, Result<PrintedMenuFile>>(menus =>
                    menus.PrintCoverPage(home, Cancellation)
                )
            ).Failed()
        );
        Assert.Equal(
            MenusErrors.MenuPageNotFound,
            (
                await Use<Menus, Result<PrintedMenuFile>>(menus =>
                    menus.PrintMenuPage(lagavulin, Cancellation)
                )
            ).Failed()
        );
    }

    [Fact]
    public async Task An_Autofill_in_a_shared_Cabinet_counts_against_the_Allowance_of_the_Member_who_runs_it()
    {
        host.LabelReader.AnswersWith(LabelReading.NothingRecognised);
        host.SignIn(niko);
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TestPhotos.Jpeg(30, 60), Cancellation)
            )
        ).Succeeded();

        (
            await Use<Autofill, Result<AutofillSuggestion>>(autofill =>
                autofill.Suggest([photo], labelOnly: false, Cancellation)
            )
        ).Succeeded();

        Assert.Equal(
            AmberRowTestHost.Allowance - 1,
            (
                await Use<Autofill, RemainingAllowance>(autofill =>
                    autofill.Allowance(Cancellation)
                )
            ).Remaining
        );
        host.SignIn(florian);
        Assert.Equal(
            AmberRowTestHost.Allowance,
            (
                await Use<Autofill, RemainingAllowance>(autofill =>
                    autofill.Allowance(Cancellation)
                )
            ).Remaining
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<BottleDetails>> Find(BottleId bottle) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Find(bottle, Cancellation));

    private Task<Result<BottleDetails>> Edit(BottleId bottle, BottleChanges changes) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Edit(bottle, changes, Cancellation)
        );

    private Task<T> Use<TFeature, T>(Func<TFeature, Task<T>> use)
        where TFeature : notnull => host.Use(use);
}
