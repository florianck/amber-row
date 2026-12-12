namespace AmberRow.Application.Tests.Menus;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Menus;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Menus;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;

public sealed class PrintedMenuTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";
    private const string PrivateNote = "Geschenk von Niko, Athen 2025.";

    private OwnerId? florian;
    private CabinetId? home;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private CabinetId Home =>
        home ?? throw new InvalidOperationException("Florian's Cabinet exists before each test.");

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration("florian", Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
        host.SignIn(Florian);
        home = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet("Zuhause"), Cancellation)
            )
        )
            .Succeeded()
            .Id;
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task The_whole_Printed_Menu_is_the_Cover_Page_then_one_Menu_Page_per_Bottle_on_the_Menu()
    {
        await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        await Add(Draft("Metaxa 12 Stars", SpiritCategory.BrandyAndCognac));
        await Add(Draft("Ardbeg Uigeadail", SpiritCategory.Whisky));
        var offMenu = await Add(Draft("Port Ellen 1979", SpiritCategory.Whisky));
        var finished = await Add(Draft("Talisker 10", SpiritCategory.Whisky));
        await Edit(offMenu, new BottleChanges { OffMenu = true });
        await Edit(finished, new BottleChanges { Finished = true });

        var printed = (await Print(menus => menus.PrintWholeMenu(Home, Cancellation))).Succeeded();

        Assert.Equal("Zuhause", printed.Title);
        Assert.Equal(
            ["Zuhause", "Ardbeg Uigeadail", "Lagavulin 16", "Metaxa 12 Stars"],
            Pages(printed).Select(page => page.Heading),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task The_Cover_Page_names_the_Cabinet_and_links_to_its_Menu()
    {
        var menuLink = (
            await host.Use<Menus, Result<MenuLink>>(menus => menus.LinkTo(Home, Cancellation))
        ).Succeeded();

        var printed = (await Print(menus => menus.PrintCoverPage(Home, Cancellation))).Succeeded();

        var cover = Assert.Single(Pages(printed));
        Assert.Equal("Zuhause", cover.Heading);
        Assert.Equal([menuLink.Address.ToString()], cover.Links);
    }

    [Fact]
    public async Task An_empty_Cabinet_prints_only_its_Cover_Page()
    {
        var printed = (await Print(menus => menus.PrintWholeMenu(Home, Cancellation))).Succeeded();

        Assert.Equal(
            ["Zuhause"],
            Pages(printed).Select(page => page.Heading),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task A_Bottles_Menu_Page_shows_what_the_Menu_shows_with_its_photo_and_without_the_private_note()
    {
        var metaxa = await Add(
            Metaxa with
            {
                Photos = [await StorePhoto(TestPhotos.Jpeg(300, 400))],
            }
        );

        var printed = (await Print(menus => menus.PrintMenuPage(metaxa, Cancellation))).Succeeded();

        Assert.Equal("Metaxa 12 Stars", printed.Title);
        var page = Assert.Single(Pages(printed));
        Assert.Equal("Metaxa 12 Stars", page.Heading);
        Assert.Contains(
            "Griechischer Brandy, vermählt mit Muskatwein.",
            page.Text,
            StringComparison.Ordinal
        );
        Assert.Contains("Rosenblätter", page.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("Niko", page.Text, StringComparison.Ordinal);
        Assert.Equal(1, page.Photos);
    }

    [Fact]
    public async Task The_whole_Printed_Menu_leaves_private_notes_out()
    {
        await Add(Metaxa);

        var printed = (await Print(menus => menus.PrintWholeMenu(Home, Cancellation))).Succeeded();

        Assert.All(Pages(printed), page =>
            Assert.DoesNotContain("Niko", page.Text, StringComparison.Ordinal)
        );
    }

    [Fact]
    public async Task A_Menu_Page_is_the_same_whatever_the_Stock()
    {
        var single = await Add(Metaxa);
        var stocked = await Add(Metaxa with { Stock = 47 });

        var printedSingle = (
            await Print(menus => menus.PrintMenuPage(single, Cancellation))
        ).Succeeded();
        var printedStocked = (
            await Print(menus => menus.PrintMenuPage(stocked, Cancellation))
        ).Succeeded();

        Assert.Equal(
            Pages(printedSingle).Select(page => (page.Heading, page.Text, page.Photos)),
            Pages(printedStocked).Select(page => (page.Heading, page.Text, page.Photos))
        );
    }

    [Fact]
    public async Task A_photo_that_cannot_be_drawn_leaves_the_Menu_Page_without_a_photo()
    {
        var bottle = await Add(
            Metaxa with
            {
                Photos = [await StorePhoto([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10])],
            }
        );

        var printed = (await Print(menus => menus.PrintMenuPage(bottle, Cancellation))).Succeeded();

        Assert.Equal(0, Assert.Single(Pages(printed)).Photos);
    }

    [Fact]
    public async Task A_Menu_Page_draws_only_the_Main_Photo_and_starring_another_changes_the_next_one()
    {
        var undrawable = await StorePhoto([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10]);
        var drawable = await StorePhoto(TestPhotos.Jpeg(300, 400));
        var bottle = await Add(Metaxa with { Photos = [undrawable] });
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.AddPhoto(bottle, drawable, Cancellation)
            )
        ).Succeeded();
        var printedBefore = (
            await Print(menus => menus.PrintMenuPage(bottle, Cancellation))
        ).Succeeded();

        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.MarkAsMainPhoto(bottle, drawable, Cancellation)
            )
        ).Succeeded();
        var printedAfter = (
            await Print(menus => menus.PrintMenuPage(bottle, Cancellation))
        ).Succeeded();

        Assert.Equal(0, Assert.Single(Pages(printedBefore)).Photos);
        Assert.Equal(1, Assert.Single(Pages(printedAfter)).Photos);
    }

    [Fact]
    public async Task Off_menu_Finished_and_unknown_Bottles_have_no_Menu_Page()
    {
        var offMenu = await Add(Draft("Port Ellen 1979", SpiritCategory.Whisky));
        var finished = await Add(Draft("Talisker 10", SpiritCategory.Whisky));
        await Edit(offMenu, new BottleChanges { OffMenu = true });
        await Edit(finished, new BottleChanges { Finished = true });

        foreach (var bottle in new[] { offMenu, finished, new BottleId(Guid.NewGuid()) })
        {
            Assert.Equal(
                MenusErrors.MenuPageNotFound,
                (await Print(menus => menus.PrintMenuPage(bottle, Cancellation))).Failed()
            );
        }
    }

    [Fact]
    public async Task Another_Owner_cannot_print_this_Owners_Cabinet_or_Bottles()
    {
        var bottle = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        await SignInAnotherOwner();

        Assert.Equal(
            MenusErrors.NotFound,
            (await Print(menus => menus.PrintWholeMenu(Home, Cancellation))).Failed()
        );
        Assert.Equal(
            MenusErrors.NotFound,
            (await Print(menus => menus.PrintCoverPage(Home, Cancellation))).Failed()
        );
        Assert.Equal(
            MenusErrors.MenuPageNotFound,
            (await Print(menus => menus.PrintMenuPage(bottle, Cancellation))).Failed()
        );
    }

    [Fact]
    public async Task An_unknown_Cabinet_has_no_Printed_Menu() =>
        Assert.Equal(
            MenusErrors.NotFound,
            (
                await Print(menus =>
                    menus.PrintWholeMenu(new CabinetId(Guid.NewGuid()), Cancellation)
                )
            ).Failed()
        );

    private static readonly BottleDraft Metaxa = new()
    {
        Name = "Metaxa 12 Stars",
        Producer = "Metaxa",
        SpiritCategory = SpiritCategory.BrandyAndCognac,
        Style = "Amber Spirit",
        Country = "GR",
        Region = "Attika",
        AgeInYears = 12,
        AlcoholByVolume = 40.5m,
        VolumeInMillilitres = 700,
        PrivateNote = PrivateNote,
        Texts =
        [
            new LanguageTexts(
                "de",
                "Griechischer Brandy, vermählt mit Muskatwein.",
                "Rosinen",
                "Honig",
                "Rosenblätter"
            ),
        ],
    };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static BottleDraft Draft(string name, SpiritCategory category) =>
        new()
        {
            Name = name,
            SpiritCategory = category,
            PrivateNote = PrivateNote,
        };

    private static IReadOnlyList<PrintedPage> Pages(PrintedMenuFile printed)
    {
        using var pdf = PdfDocument.Open(printed.Pdf.ToArray());
        return [.. pdf.GetPages().Select(PrintedPage.Of)];
    }

    private Task<Result<PrintedMenuFile>> Print(Func<Menus, Task<Result<PrintedMenuFile>>> print) =>
        host.Use(print);

    private async Task SignInAnotherOwner()
    {
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        var niko = (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterInvitedOwner(
                    new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
        host.SignIn(niko);
    }

    private async Task<BottleId> Add(BottleDraft draft) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Add(Home, draft, Cancellation)
            )
        )
            .Succeeded()
            .Id;

    private async Task Edit(BottleId bottle, BottleChanges changes) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Edit(bottle, changes, Cancellation)
            )
        ).Succeeded();

    private async Task<PhotoKey> StorePhoto(byte[] photo) =>
        (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(photo, Cancellation)
            )
        ).Succeeded();

    private sealed record PrintedPage(
        string Heading,
        string Text,
        IReadOnlyList<string> Links,
        int Photos
    )
    {
        public static PrintedPage Of(Page page)
        {
            var words = page.GetWords().ToList();
            var largest = words.Max(word => word.Letters[0].PointSize);
            return new PrintedPage(
                string.Join(
                    ' ',
                    words
                        .Where(word => word.Letters[0].PointSize >= largest - 0.01)
                        .Select(word => word.Text)
                ),
                string.Join(' ', words.Select(word => word.Text)),
                [.. page.GetHyperlinks().Select(link => link.Uri)],
                page.GetImages().Count()
            );
        }
    }
}
