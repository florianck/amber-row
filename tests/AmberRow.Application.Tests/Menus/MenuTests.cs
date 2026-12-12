namespace AmberRow.Application.Tests.Menus;

using System.Globalization;
using System.Text.RegularExpressions;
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

public sealed class MenuTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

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
    public async Task A_Guest_sees_the_Cabinet_by_name_with_its_Bottles_grouped_by_Spirit_Category()
    {
        var metaxa = await Add(Metaxa);
        var lagavulin = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        var ardbeg = await Add(Draft("ardbeg Uigeadail", SpiritCategory.Whisky));
        var hendricks = await Add(Draft("Hendrick's", SpiritCategory.Gin));
        host.SignOut();

        var menu = (await MenuOf(Home)).Succeeded();

        Assert.Equal("Zuhause", menu.CabinetName);
        Assert.Equal(
            [
                (SpiritCategory.Whisky, new[] { ardbeg, lagavulin }),
                (SpiritCategory.BrandyAndCognac, [metaxa]),
                (SpiritCategory.Gin, [hendricks]),
            ],
            menu.Sections.Select(section =>
                (section.SpiritCategory, section.Bottles.Select(bottle => bottle.Id).ToArray())
            )
        );
    }

    [Fact]
    public async Task A_Guest_sees_what_a_Bottle_is_without_its_private_note()
    {
        var metaxa = await Add(Metaxa with { Photos = [await StorePhoto()] });
        host.SignOut();

        var shown = Assert.Single(Assert.Single((await MenuOf(Home)).Succeeded().Sections).Bottles);

        Assert.Equal(metaxa, shown.Id);
        Assert.Equal("Metaxa 12 Stars", shown.Name);
        Assert.Equal("Metaxa", shown.Producer);
        Assert.Equal(SpiritCategory.BrandyAndCognac, shown.SpiritCategory);
        Assert.Equal("Amber Spirit", shown.Style);
        Assert.Equal("GR", shown.Country);
        Assert.Equal("Attika", shown.Region);
        Assert.Equal(12, shown.AgeInYears);
        Assert.Equal(40.5m, shown.AlcoholByVolume);
        Assert.Equal(700, shown.VolumeInMillilitres);
        Assert.Single(shown.Photos);
        Assert.Equal("Griechischer Brandy, vermählt mit Muskatwein.", shown.Description);
        Assert.Equal("Rosinen", shown.Nose);
        Assert.Equal("Honig", shown.Palate);
        Assert.Equal("Rosenblätter", shown.Finish);
        Assert.DoesNotContain(typeof(MenuBottle).GetProperties(), property =>
            property.Name.Contains("Note", StringComparison.Ordinal)
        );
    }

    [Fact]
    public async Task A_Guest_sees_every_photo_of_a_Bottle_with_the_Main_Photo_first_and_the_others_in_their_stored_order()
    {
        var (front, back, detail) = (await StorePhoto(), await StorePhoto(), await StorePhoto());
        var metaxa = await Add(Metaxa with { Photos = [front] });
        await AddPhoto(metaxa, back);
        await AddPhoto(metaxa, detail);
        await MarkAsMainPhoto(metaxa, detail);
        host.SignOut();

        var shown = Assert.Single(Assert.Single((await MenuOf(Home)).Succeeded().Sections).Bottles);

        Assert.Equal([detail, front, back], shown.Photos);
    }

    [Fact]
    public async Task A_Bottle_without_any_details_shows_only_its_name_and_Spirit_Category()
    {
        await Add(Draft("Cointreau", SpiritCategory.Liqueur));
        host.SignOut();

        var shown = Assert.Single(Assert.Single((await MenuOf(Home)).Succeeded().Sections).Bottles);

        Assert.Equal(("Cointreau", SpiritCategory.Liqueur), (shown.Name, shown.SpiritCategory));
        Assert.Null(shown.Producer);
        Assert.Null(shown.Country);
        Assert.Null(shown.AgeInYears);
        Assert.Null(shown.AlcoholByVolume);
        Assert.Empty(shown.Photos);
        Assert.Null(shown.Description);
        Assert.Null(shown.Finish);
    }

    [Fact]
    public async Task The_texts_on_the_Menu_are_those_in_the_Source_Language()
    {
        await Add(
            Draft("Metaxa 12 Stars", SpiritCategory.BrandyAndCognac) with
            {
                Texts =
                [
                    new LanguageTexts("en", "Greek brandy", "Raisins", Palate: null, Finish: null),
                    new LanguageTexts(
                        "de",
                        "Griechischer Brandy",
                        "Rosinen",
                        Palate: null,
                        Finish: null
                    ),
                ],
            }
        );
        host.SignOut();

        var shown = Assert.Single(Assert.Single((await MenuOf(Home)).Succeeded().Sections).Bottles);

        Assert.Equal(("Griechischer Brandy", "Rosinen"), (shown.Description, shown.Nose));
    }

    [Fact]
    public async Task Off_menu_and_Finished_Bottles_are_not_on_the_Menu()
    {
        var shown = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        var offMenu = await Add(Draft("Port Ellen 1979", SpiritCategory.Whisky));
        var finished = await Add(Draft("Talisker 10", SpiritCategory.Whisky));
        var finishedGin = await Add(Draft("Monkey 47", SpiritCategory.Gin));
        await Edit(offMenu, new BottleChanges { OffMenu = true });
        await Edit(finished, new BottleChanges { Finished = true });
        await Edit(finishedGin, new BottleChanges { Finished = true, OffMenu = true });
        host.SignOut();

        var menu = (await MenuOf(Home)).Succeeded();

        Assert.Equal(
            [shown],
            menu.Sections.SelectMany(section => section.Bottles).Select(bottle => bottle.Id)
        );
        Assert.Equal(
            [SpiritCategory.Whisky],
            menu.Sections.Select(section => section.SpiritCategory)
        );
    }

    [Fact]
    public async Task The_Menu_shows_exactly_the_Bottles_the_Owner_sees_as_on_the_Menu()
    {
        await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        await Edit(
            await Add(Draft("Port Ellen 1979", SpiritCategory.Whisky)),
            new BottleChanges { OffMenu = true }
        );
        await Edit(
            await Add(Draft("Talisker 10", SpiritCategory.Whisky)),
            new BottleChanges { Finished = true }
        );
        await Edit(
            await Add(Draft("Monkey 47", SpiritCategory.Gin)),
            new BottleChanges { Finished = true, OffMenu = true }
        );
        var onMenuForTheOwner = (
            await host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
                bottles.InCabinet(Home, Cancellation)
            )
        )
            .Succeeded()
            .Where(bottle => bottle.OnMenu)
            .Select(bottle => bottle.Id);
        host.SignOut();

        var menu = (await MenuOf(Home)).Succeeded();

        Assert.Equal(
            onMenuForTheOwner,
            menu.Sections.SelectMany(section => section.Bottles).Select(bottle => bottle.Id)
        );
    }

    [Fact]
    public async Task A_Bottle_back_on_the_Menu_is_shown_again()
    {
        var bottle = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        await Edit(bottle, new BottleChanges { Finished = true });
        await Edit(bottle, new BottleChanges { Finished = false });

        var menu = (await MenuOf(Home)).Succeeded();

        Assert.Equal(
            [bottle],
            menu.Sections.SelectMany(section => section.Bottles).Select(shown => shown.Id)
        );
    }

    [Fact]
    public async Task A_moved_Bottle_leaves_the_Menu_of_its_old_Cabinet_for_that_of_the_new_one()
    {
        var bottle = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        var office = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet("Büro"), Cancellation)
            )
        )
            .Succeeded()
            .Id;
        await Edit(bottle, new BottleChanges { Cabinet = office });
        host.SignOut();

        Assert.Empty((await MenuOf(Home)).Succeeded().Sections);
        Assert.Equal(
            [bottle],
            (await MenuOf(office))
                .Succeeded()
                .Sections.SelectMany(section => section.Bottles)
                .Select(shown => shown.Id)
        );
    }

    [Fact]
    public async Task A_deleted_Bottle_is_no_longer_on_the_Menu()
    {
        var bottle = await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        (
            await host.Use<Bottles, Result>(bottles => bottles.Delete(bottle, Cancellation))
        ).Succeeded();
        host.SignOut();

        Assert.Empty((await MenuOf(Home)).Succeeded().Sections);
    }

    [Fact]
    public async Task An_empty_Cabinet_has_a_Menu_without_sections()
    {
        host.SignOut();

        var menu = (await MenuOf(Home)).Succeeded();

        Assert.Equal(("Zuhause", 0), (menu.CabinetName, menu.Sections.Count));
    }

    [Fact]
    public async Task The_Menu_of_another_Cabinet_shows_none_of_these_Bottles()
    {
        await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        var office = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet("Büro"), Cancellation)
            )
        )
            .Succeeded()
            .Id;
        host.SignOut();

        var menu = (await MenuOf(office)).Succeeded();

        Assert.Equal(("Büro", 0), (menu.CabinetName, menu.Sections.Count));
    }

    [Fact]
    public async Task An_unknown_Cabinet_has_no_Menu() =>
        Assert.Equal(MenusErrors.NotFound, (await MenuOf(new CabinetId(Guid.NewGuid()))).Failed());

    [Fact]
    public async Task A_deleted_Cabinet_has_no_Menu_any_more()
    {
        await Add(Draft("Lagavulin 16", SpiritCategory.Whisky));
        (
            await host.Use<Cabinets, Result>(cabinets => cabinets.Delete(Home, Cancellation))
        ).Succeeded();
        host.SignOut();

        Assert.Equal(MenusErrors.NotFound, (await MenuOf(Home)).Failed());
    }

    [Fact]
    public async Task The_Owner_gets_the_Menu_link_from_the_public_base_address()
    {
        var link = (await LinkTo(Home)).Succeeded();

        Assert.Equal(new Uri($"{AmberRowTestHost.PublicBaseUrl}/menu/{Home.Value}"), link.Address);
    }

    [Fact]
    public async Task The_QR_code_of_the_Menu_link_has_a_quiet_zone_of_four_modules()
    {
        var qrCode = (await LinkTo(Home)).Succeeded().QrCode;

        var (left, top, right, bottom) = DarkModuleBounds(qrCode.Path);

        Assert.Equal(4, left);
        Assert.Equal(4, top);
        Assert.Equal(4, qrCode.Size - right);
        Assert.Equal(4, qrCode.Size - bottom);
    }

    private static (int Left, int Top, int Right, int Bottom) DarkModuleBounds(string path)
    {
        var (x, y, startX, startY) = (0, 0, 0, 0);
        var (left, top, right, bottom) = (int.MaxValue, int.MaxValue, int.MinValue, int.MinValue);
        foreach (
            Match command in Regex.Matches(
                path,
                @"(?<command>[MhvzZ])\s*(?<first>-?\d+)?(?:,(?<second>-?\d+))?",
                RegexOptions.ExplicitCapture,
                TimeSpan.FromSeconds(1)
            )
        )
        {
            var first = command.Groups["first"].Success
                ? int.Parse(command.Groups["first"].Value, CultureInfo.InvariantCulture)
                : 0;
            switch (command.Groups["command"].Value)
            {
                case "M":
                    (x, y) = (
                        first,
                        int.Parse(command.Groups["second"].Value, CultureInfo.InvariantCulture)
                    );
                    (startX, startY) = (x, y);
                    break;
                case "h":
                    x += first;
                    break;
                case "v":
                    y += first;
                    break;
                default:
                    (x, y) = (startX, startY);
                    break;
            }

            (left, top) = (Math.Min(left, x), Math.Min(top, y));
            (right, bottom) = (Math.Max(right, x), Math.Max(bottom, y));
        }

        return (left, top, right, bottom);
    }

    [Fact]
    public async Task Another_Owners_Cabinet_has_no_Menu_link_for_this_Owner()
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

        Assert.Equal(MenusErrors.NotFound, (await LinkTo(Home)).Failed());
        Assert.Equal(MenusErrors.NotFound, (await LinkTo(new CabinetId(Guid.NewGuid()))).Failed());
    }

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
        PrivateNote = "Geschenk von Niko, Athen 2025.",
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
        new() { Name = name, SpiritCategory = category };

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

    private async Task AddPhoto(BottleId bottle, PhotoKey photo) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.AddPhoto(bottle, photo, Cancellation)
            )
        ).Succeeded();

    private async Task MarkAsMainPhoto(BottleId bottle, PhotoKey photo) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.MarkAsMainPhoto(bottle, photo, Cancellation)
            )
        ).Succeeded();

    private async Task<PhotoKey> StorePhoto() =>
        (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TinyJpeg, Cancellation)
            )
        ).Succeeded();

    private static readonly byte[] TinyJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10];

    private Task<Result<Menu>> MenuOf(CabinetId cabinet) =>
        host.Use<Menus, Result<Menu>>(menus => menus.Of(cabinet, Cancellation));

    private Task<Result<MenuLink>> LinkTo(CabinetId cabinet) =>
        host.Use<Menus, Result<MenuLink>>(menus => menus.LinkTo(cabinet, Cancellation));
}
