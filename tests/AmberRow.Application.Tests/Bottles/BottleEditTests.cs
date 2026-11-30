namespace AmberRow.Application.Tests.Bottles;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleEditTests(AmberRowTestHost host) : IAsyncLifetime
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
    public async Task An_Off_menu_Bottle_leaves_the_Menu_but_stays_in_the_Cabinet()
    {
        var added = (await Add(Metaxa)).Succeeded();

        var edited = (await Edit(added.Id, new BottleChanges { OffMenu = true })).Succeeded();

        Assert.True(edited.OffMenu);
        Assert.False(edited.Finished);
        Assert.False(edited.OnMenu);
        var listed = Assert.Single((await InCabinet()).Succeeded());
        Assert.Equal((true, false, false), (listed.OffMenu, listed.Finished, listed.OnMenu));
    }

    [Fact]
    public async Task A_Finished_Bottle_leaves_the_Menu_but_stays_in_the_Cabinets_history()
    {
        var added = (await Add(Metaxa)).Succeeded();

        (await Edit(added.Id, new BottleChanges { Finished = true })).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal((false, true, false), (found.OffMenu, found.Finished, found.OnMenu));
        var listed = Assert.Single((await InCabinet()).Succeeded());
        Assert.Equal((false, true, false), (listed.OffMenu, listed.Finished, listed.OnMenu));
    }

    [Fact]
    public async Task Off_menu_and_Finished_are_independent_and_undone_one_at_a_time()
    {
        var added = (await Add(Metaxa)).Succeeded();
        (await Edit(added.Id, new BottleChanges { OffMenu = true })).Succeeded();
        (await Edit(added.Id, new BottleChanges { Finished = true })).Succeeded();

        var unfinished = (await Edit(added.Id, new BottleChanges { Finished = false })).Succeeded();

        Assert.Equal(
            (true, false, false),
            (unfinished.OffMenu, unfinished.Finished, unfinished.OnMenu)
        );
        (await Edit(added.Id, new BottleChanges { Finished = true })).Succeeded();
        var backOnMenuButFinished = (
            await Edit(added.Id, new BottleChanges { OffMenu = false })
        ).Succeeded();
        Assert.Equal(
            (false, true, false),
            (
                backOnMenuButFinished.OffMenu,
                backOnMenuButFinished.Finished,
                backOnMenuButFinished.OnMenu
            )
        );
    }

    [Fact]
    public async Task Undoing_both_puts_the_Bottle_back_on_the_Menu()
    {
        var added = (await Add(Metaxa)).Succeeded();
        (await Edit(added.Id, new BottleChanges { OffMenu = true, Finished = true })).Succeeded();

        (await Edit(added.Id, new BottleChanges { OffMenu = false, Finished = false })).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal((false, false, true), (found.OffMenu, found.Finished, found.OnMenu));
    }

    [Fact]
    public async Task Flipping_a_switch_leaves_every_detail_as_it_was()
    {
        var added = (await Add(Metaxa)).Succeeded();

        (await Edit(added.Id, new BottleChanges { OffMenu = true })).Succeeded();

        Assert.Equal(
            added with
            {
                OffMenu = true,
                OnMenu = false,
            },
            (await Find(added.Id)).Succeeded(),
            new DetailsComparer()
        );
    }

    [Fact]
    public async Task An_Owner_corrects_every_field_of_a_Bottle()
    {
        var added = (await Add(Metaxa)).Succeeded();

        var edited = (
            await Edit(
                added.Id,
                new BottleChanges
                {
                    Draft = new BottleDraft
                    {
                        Name = " Metaxa Private Reserve ",
                        Producer = "Metaxa S.A.",
                        SpiritCategory = SpiritCategory.Other,
                        Style = "",
                        Country = "cy",
                        Region = null,
                        AgeInYears = 30,
                        AlcoholByVolume = 40m,
                        VolumeInMillilitres = 500,
                        PrivateNote = "Aus Zypern mitgebracht.",
                        Texts = [Texts("de", nose: " Rosinen ", finish: "Eiche")],
                    },
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal(edited, found, new DetailsComparer());
        Assert.Equal(added.Id, found.Id);
        Assert.Equal(Home, found.Cabinet);
        Assert.Equal("Metaxa Private Reserve", found.Name);
        Assert.Equal("Metaxa S.A.", found.Producer);
        Assert.Equal(SpiritCategory.Other, found.SpiritCategory);
        Assert.Null(found.Style);
        Assert.Equal("CY", found.Country);
        Assert.Null(found.Region);
        Assert.Equal(30, found.AgeInYears);
        Assert.Equal(40m, found.AlcoholByVolume);
        Assert.Equal(500, found.VolumeInMillilitres);
        Assert.Equal("Aus Zypern mitgebracht.", found.PrivateNote);
        Assert.Equal([Texts("de", nose: "Rosinen", finish: "Eiche")], found.Texts);
        Assert.True(found.OnMenu);
    }

    [Fact]
    public async Task Correcting_the_details_keeps_the_switches_and_texts_in_other_languages()
    {
        var added = (
            await Add(Metaxa with { Texts = [Texts("de"), Texts("en", description: "Brandy.")] })
        ).Succeeded();
        (await Edit(added.Id, new BottleChanges { Finished = true })).Succeeded();

        (
            await Edit(
                added.Id,
                new BottleChanges
                {
                    Draft = Metaxa with { Texts = [Texts("de", description: "Griechisch.")] },
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.True(found.Finished);
        Assert.Equal(
            [Texts("de", description: "Griechisch."), Texts("en", description: "Brandy.")],
            found.Texts
        );
    }

    [Fact]
    public async Task Details_and_switches_change_together()
    {
        var added = (await Add(Metaxa)).Succeeded();

        (
            await Edit(
                added.Id,
                new BottleChanges
                {
                    Draft = Metaxa with { Name = "Metaxa 7 Stars" },
                    OffMenu = true,
                    Finished = true,
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal("Metaxa 7 Stars", found.Name);
        Assert.Equal((true, true), (found.OffMenu, found.Finished));
    }

    public static TheoryData<BottleDraft, Error> Refusals =>
        new()
        {
            { Metaxa with { Name = " " }, BottlesErrors.NameRequired },
            { Metaxa with { SpiritCategory = null }, BottlesErrors.SpiritCategoryRequired },
            { Metaxa with { Producer = new string('x', 101) }, BottlesErrors.ProducerTooLong },
            { Metaxa with { Country = "XX" }, BottlesErrors.CountryUnknown },
            { Metaxa with { AgeInYears = 0 }, BottlesErrors.AgeInvalid },
            { Metaxa with { AlcoholByVolume = 45.25m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { VolumeInMillilitres = 0 }, BottlesErrors.VolumeInvalid },
            { Metaxa with { PrivateNote = new string('x', 1001) }, BottlesErrors.NoteTooLong },
            {
                Metaxa with
                {
                    Texts = [Texts("de", palate: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            { Metaxa with { Texts = [Texts("deutsch!")] }, BottlesErrors.LanguageInvalid },
            { Metaxa with { Texts = [Texts("de"), Texts("DE")] }, BottlesErrors.LanguageRepeated },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public async Task A_correction_that_breaks_a_rule_is_refused_and_changes_nothing(
        BottleDraft draft,
        Error refusal
    )
    {
        var added = (await Add(Metaxa)).Succeeded();

        Assert.Equal(
            refusal,
            (await Edit(added.Id, new BottleChanges { Draft = draft, OffMenu = true })).Failed()
        );

        Assert.Equal(added, (await Find(added.Id)).Succeeded(), new DetailsComparer());
    }

    [Fact]
    public async Task An_unknown_Bottle_is_not_edited() =>
        Assert.Equal(
            BottlesErrors.NotFound,
            (
                await Edit(new BottleId(Guid.NewGuid()), new BottleChanges { Finished = true })
            ).Failed()
        );

    [Fact]
    public async Task An_Owner_cannot_edit_another_Owners_Bottle()
    {
        var florians = (await Add(Metaxa)).Succeeded();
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
        ).Succeeded();

        host.SignIn(niko.Owner.Id);

        Assert.Equal(
            BottlesErrors.NotFound,
            (
                await Edit(
                    florians.Id,
                    new BottleChanges { Draft = Metaxa with { Name = "Meins" }, Finished = true }
                )
            ).Failed()
        );
        host.SignIn(Florian);
        Assert.Equal(florians, (await Find(florians.Id)).Succeeded(), new DetailsComparer());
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
        Texts = [Texts("de", description: "Griechischer Brandy.", palate: "Honig")],
    };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static LanguageTexts Texts(
        string language,
        string? description = null,
        string? nose = null,
        string? palate = null,
        string? finish = null
    ) => new(language, description, nose, palate, finish);

    private Task<Result<BottleDetails>> Add(BottleDraft draft) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Add(Home, draft, Cancellation));

    private Task<Result<BottleDetails>> Edit(BottleId id, BottleChanges changes) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Edit(id, changes, Cancellation)
        );

    private Task<Result<BottleDetails>> Find(BottleId id) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Find(id, Cancellation));

    private Task<Result<BottleSummary[]>> InCabinet() =>
        host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
            bottles.InCabinet(Home, Cancellation)
        );

    private sealed class DetailsComparer : IEqualityComparer<BottleDetails>
    {
        public bool Equals(BottleDetails? x, BottleDetails? y) =>
            x is not null
            && y is not null
            && (x with { Texts = [] }) == (y with { Texts = [] })
            && x.Texts.SequenceEqual(y.Texts);

        public int GetHashCode(BottleDetails obj) => obj.Id.GetHashCode();
    }
}
