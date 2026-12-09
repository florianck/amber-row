namespace AmberRow.Application.Tests.Bottles;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private OwnerId? florian;
    private OwnerId? niko;
    private CabinetId? home;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private OwnerId Niko =>
        niko ?? throw new InvalidOperationException("Niko registers before each test.");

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
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        niko = (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterInvitedOwner(
                    new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
        home = await CreateCabinet(Florian, "Zuhause");
        host.SignIn(Florian);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_adds_a_Bottle_by_hand_and_finds_every_detail_on_it()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal(Home, found.Cabinet);
        Assert.Equal("Metaxa 12 Stars", found.Name);
        Assert.Equal("Metaxa", found.Producer);
        Assert.Equal(SpiritCategory.BrandyAndCognac, found.SpiritCategory);
        Assert.Equal("Amber Spirit", found.Style);
        Assert.Equal("GR", found.Country);
        Assert.Equal("Attika", found.Region);
        Assert.Equal(12, found.AgeInYears);
        Assert.Equal(40.5m, found.AlcoholByVolume);
        Assert.Equal(700, found.VolumeInMillilitres);
        Assert.Equal("Geschenk von Niko, Athen 2025.", found.PrivateNote);
        Assert.Equal("de", found.SourceLanguage);
        Assert.Equal(
            [
                Texts(
                    "de",
                    description: "Griechischer Brandy, nose: vermählt mit Muskatwein.",
                    palate: "Honig, finish: Rosenblätter"
                ),
            ],
            found.Texts
        );
        Assert.Equal(found.Name, added.Name);
        Assert.Equal(found.Texts, added.Texts);
    }

    [Fact]
    public async Task A_new_Bottle_is_on_the_Menu()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();

        Assert.True(added.OnMenu);
        Assert.True(Assert.Single((await InCabinet(Home)).Succeeded()).OnMenu);
    }

    [Fact]
    public async Task A_name_and_a_Spirit_Category_are_enough()
    {
        var added = (
            await Add(
                Home,
                new BottleDraft { Name = "Cointreau", SpiritCategory = SpiritCategory.Liqueur }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal("Cointreau", found.Name);
        Assert.Equal(SpiritCategory.Liqueur, found.SpiritCategory);
        Assert.Null(found.Producer);
        Assert.Null(found.Style);
        Assert.Null(found.Country);
        Assert.Null(found.Region);
        Assert.Null(found.AgeInYears);
        Assert.Null(found.AlcoholByVolume);
        Assert.Null(found.VolumeInMillilitres);
        Assert.Null(found.PrivateNote);
        Assert.Equal([Texts("de")], found.Texts);
    }

    [Fact]
    public async Task Texts_are_kept_without_surrounding_spaces_and_blank_ones_are_left_empty()
    {
        var added = (
            await Add(
                Home,
                new BottleDraft
                {
                    Name = "  Talisker 10 ",
                    SpiritCategory = SpiritCategory.Whisky,
                    Producer = "   ",
                    Style = " Single Malt ",
                    Country = " gb ",
                    Region = "",
                    PrivateNote = "\n",
                    Texts = [Texts("de", description: " Rauchig ", nose: "  ", finish: "Lang ")],
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal("Talisker 10", found.Name);
        Assert.Null(found.Producer);
        Assert.Equal("Single Malt", found.Style);
        Assert.Equal("GB", found.Country);
        Assert.Null(found.Region);
        Assert.Null(found.PrivateNote);
        Assert.Equal([Texts("de", description: "Rauchig", finish: "Lang")], found.Texts);
    }

    [Fact]
    public async Task Texts_in_further_languages_are_kept_beside_the_Source_Language()
    {
        var added = (
            await Add(Home, Metaxa with { Texts = [Texts("en-gb", description: "Greek brandy.")] })
        ).Succeeded();

        Assert.Equal(
            [Texts("de"), Texts("en-GB", description: "Greek brandy.")],
            (await Find(added.Id)).Succeeded().Texts
        );
    }

    [Fact]
    public async Task Texts_come_in_the_Source_Language_first_then_the_others_by_language()
    {
        var added = (
            await Add(
                Home,
                Metaxa with
                {
                    Texts = [Texts("fr", nose: "Miel"), Texts("de"), Texts("en", nose: "Honey")],
                }
            )
        ).Succeeded();

        Assert.Equal(
            [Texts("de"), Texts("en", nose: "Honey"), Texts("fr", nose: "Miel")],
            (await Find(added.Id)).Succeeded().Texts
        );
    }

    public static TheoryData<BottleDraft, Error> Refusals =>
        new()
        {
            { Metaxa with { Name = " " }, BottlesErrors.NameRequired },
            { Metaxa with { Name = new string('x', 101) }, BottlesErrors.NameTooLong },
            { Metaxa with { SpiritCategory = null }, BottlesErrors.SpiritCategoryRequired },
            {
                Metaxa with
                {
                    SpiritCategory = (SpiritCategory)99,
                },
                BottlesErrors.SpiritCategoryRequired
            },
            { Metaxa with { Producer = new string('x', 101) }, BottlesErrors.ProducerTooLong },
            { Metaxa with { Style = new string('x', 61) }, BottlesErrors.StyleTooLong },
            { Metaxa with { Country = "XX" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Country = "GRC" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Country = "UK" }, BottlesErrors.CountryUnknown },
            { Metaxa with { Region = new string('x', 61) }, BottlesErrors.RegionTooLong },
            { Metaxa with { AgeInYears = 0 }, BottlesErrors.AgeInvalid },
            { Metaxa with { AgeInYears = 101 }, BottlesErrors.AgeInvalid },
            { Metaxa with { AlcoholByVolume = -0.1m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { AlcoholByVolume = 100.1m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { AlcoholByVolume = 45.25m }, BottlesErrors.AlcoholInvalid },
            { Metaxa with { VolumeInMillilitres = 0 }, BottlesErrors.VolumeInvalid },
            { Metaxa with { VolumeInMillilitres = 10_001 }, BottlesErrors.VolumeInvalid },
            { Metaxa with { PrivateNote = new string('x', 1001) }, BottlesErrors.NoteTooLong },
        };

    public static TheoryData<BottleDraft, Error> TextRefusals =>
        new()
        {
            {
                Metaxa with
                {
                    Texts = [Texts("de", description: new string('x', 2001))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", nose: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", palate: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            {
                Metaxa with
                {
                    Texts = [Texts("de", finish: new string('x', 501))],
                },
                BottlesErrors.TextTooLong
            },
            { Metaxa with { Texts = [Texts("deutsch!")] }, LanguageErrors.TagInvalid },
            {
                Metaxa with
                {
                    Texts = [Texts("de", description: "Eins"), Texts("DE", description: "Zwei")],
                },
                BottlesErrors.LanguageRepeated
            },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    [MemberData(nameof(TextRefusals))]
    public async Task A_Bottle_that_breaks_a_rule_is_refused_and_not_stored(
        BottleDraft draft,
        Error refusal
    )
    {
        Assert.Equal(refusal, (await Add(Home, draft)).Failed());

        Assert.Empty((await InCabinet(Home)).Succeeded());
    }

    [Fact]
    public async Task A_Bottle_breaking_several_rules_is_refused_for_the_first_in_the_forms_order() =>
        Assert.Equal(
            BottlesErrors.ProducerTooLong,
            (
                await Add(
                    Home,
                    Metaxa with
                    {
                        Producer = new string('x', 101),
                        AgeInYears = 0,
                        PrivateNote = new string('x', 1001),
                    }
                )
            ).Failed()
        );

    [Fact]
    public async Task Texts_at_their_longest_are_kept()
    {
        var added = (
            await Add(
                Home,
                Metaxa with
                {
                    Name = new string('n', 100),
                    Producer = new string('p', 100),
                    Style = new string('s', 60),
                    Region = new string('r', 60),
                    PrivateNote = new string('o', 1000),
                    Texts =
                    [
                        Texts(
                            "de",
                            description: new string('d', 2000),
                            nose: new string('a', 500),
                            palate: new string('b', 500),
                            finish: new string('c', 500)
                        ),
                    ],
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal(100, found.Name.Length);
        Assert.Equal(1000, found.PrivateNote?.Length);
        Assert.Equal(2000, Assert.Single(found.Texts).Description?.Length);
    }

    [Theory]
    [InlineData(1, 0, 1)]
    [InlineData(100, 100, 10_000)]
    [InlineData(18, 45.8, 50)]
    public async Task Numbers_at_the_edges_of_their_range_are_kept(
        int age,
        double alcohol,
        int volume
    )
    {
        var added = (
            await Add(
                Home,
                Metaxa with
                {
                    AgeInYears = age,
                    AlcoholByVolume = (decimal)alcohol,
                    VolumeInMillilitres = volume,
                }
            )
        ).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal(age, found.AgeInYears);
        Assert.Equal((decimal)alcohol, found.AlcoholByVolume);
        Assert.Equal(volume, found.VolumeInMillilitres);
    }

    [Fact]
    public async Task A_Cabinet_lists_its_Bottles_by_name_and_no_other_Cabinets()
    {
        var office = await CreateCabinet(Florian, "Büro");
        (await Add(Home, Draft("Talisker 10", SpiritCategory.Whisky))).Succeeded();
        (await Add(Home, Draft("Monkey 47", SpiritCategory.Gin))).Succeeded();
        (await Add(Home, Draft("lagavulin 16", SpiritCategory.Whisky))).Succeeded();
        (await Add(office, Draft("Hennessy VSOP", SpiritCategory.BrandyAndCognac))).Succeeded();

        Assert.Equal(
            ["lagavulin 16", "Monkey 47", "Talisker 10"],
            (await InCabinet(Home)).Succeeded().Select(bottle => bottle.Name),
            StringComparer.Ordinal
        );
        var listed = Assert.Single((await InCabinet(office)).Succeeded());
        Assert.Equal("Hennessy VSOP", listed.Name);
        Assert.Equal(SpiritCategory.BrandyAndCognac, listed.SpiritCategory);
    }

    [Fact]
    public async Task A_listed_Bottle_carries_what_its_row_shows()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();

        Assert.Equal(
            [
                new BottleSummary(
                    added.Id,
                    "Metaxa 12 Stars",
                    SpiritCategory.BrandyAndCognac,
                    "Amber Spirit",
                    12,
                    40.5m,
                    OffMenu: false,
                    Finished: false,
                    OnMenu: true,
                    MainPhoto: null
                ),
            ],
            (await InCabinet(Home)).Succeeded()
        );
    }

    [Fact]
    public async Task Two_identical_Bottles_are_two_Bottles()
    {
        var first = (await Add(Home, Metaxa)).Succeeded();
        var second = (await Add(Home, Metaxa)).Succeeded();

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(2, (await InCabinet(Home)).Succeeded().Length);
    }

    [Fact]
    public async Task Bottle_ids_are_random_version_4_GUIDs()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();

        Assert.Equal(4, added.Id.Value.Version);
    }

    [Fact]
    public async Task An_unknown_Cabinet_holds_no_Bottles()
    {
        var unknown = new CabinetId(Guid.NewGuid());

        Assert.Equal(BottlesErrors.CabinetNotFound, (await Add(unknown, Metaxa)).Failed());
        Assert.Equal(BottlesErrors.CabinetNotFound, (await InCabinet(unknown)).Failed());
    }

    [Fact]
    public async Task An_unknown_Bottle_is_not_found() =>
        Assert.Equal(BottlesErrors.NotFound, (await Find(new BottleId(Guid.NewGuid()))).Failed());

    [Fact]
    public async Task An_Owner_neither_adds_to_nor_sees_another_Owners_Cabinet_or_Bottle()
    {
        var florians = (await Add(Home, Metaxa)).Succeeded();

        host.SignIn(Niko);

        Assert.Equal(BottlesErrors.CabinetNotFound, (await Add(Home, Metaxa)).Failed());
        Assert.Equal(BottlesErrors.CabinetNotFound, (await InCabinet(Home)).Failed());
        Assert.Equal(BottlesErrors.NotFound, (await Find(florians.Id)).Failed());
        host.SignIn(Florian);
        Assert.Equal(
            [florians.Id],
            (await InCabinet(Home)).Succeeded().Select(bottle => bottle.Id)
        );
    }

    [Fact]
    public async Task Without_a_signed_in_Owner_no_Bottle_is_found()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();

        host.SignOut();

        Assert.Equal(BottlesErrors.CabinetNotFound, (await InCabinet(Home)).Failed());
        Assert.Equal(BottlesErrors.NotFound, (await Find(added.Id)).Failed());
    }

    [Fact]
    public async Task Deleting_an_account_removes_the_Owners_Bottles_and_no_one_elses()
    {
        var office = await CreateCabinet(Florian, "Büro");
        (await Add(Home, Metaxa)).Succeeded();
        (await Add(office, Metaxa)).Succeeded();
        var nikosCabinet = await CreateCabinet(Niko, "Zuhause");
        host.SignIn(Niko);
        var nikos = (await Add(nikosCabinet, Metaxa)).Succeeded();

        (await DeleteAccount(Florian, "florian")).Succeeded();

        host.SignIn(Niko);
        Assert.Equal(
            [nikos.Id],
            (await InCabinet(nikosCabinet)).Succeeded().Select(bottle => bottle.Id)
        );
        Assert.Equal(nikos.Texts, (await Find(nikos.Id)).Succeeded().Texts);
    }

    [Fact]
    public async Task A_failing_reaction_to_the_deletion_keeps_the_Owners_Bottles()
    {
        var added = (await Add(Home, Metaxa)).Succeeded();
        host.DomainEvents.FailWith(new InvalidOperationException("A reaction failed."));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            DeleteAccount(Florian, "florian")
        );

        Assert.Equal(added.Texts, (await Find(added.Id)).Succeeded().Texts);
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
            Texts(
                "de",
                description: "Griechischer Brandy, nose: vermählt mit Muskatwein.",
                palate: "Honig, finish: Rosenblätter"
            ),
        ],
    };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static LanguageTexts Texts(
        string language,
        string? description = null,
        string? nose = null,
        string? palate = null,
        string? finish = null
    ) => new(language, description, nose, palate, finish);

    private static BottleDraft Draft(string name, SpiritCategory category) =>
        new() { Name = name, SpiritCategory = category };

    private Task<Result<BottleDetails>> Add(CabinetId cabinet, BottleDraft draft) =>
        Use(bottles => bottles.Add(cabinet, draft, Cancellation));

    private Task<Result<BottleDetails>> Find(BottleId id) =>
        Use(bottles => bottles.Find(id, Cancellation));

    private Task<Result<BottleSummary[]>> InCabinet(CabinetId cabinet) =>
        Use(bottles => bottles.InCabinet(cabinet, Cancellation));

    private Task<Result> DeleteAccount(OwnerId owner, string typedUsername) =>
        host.Use<Auth, Result>(auth =>
            auth.DeleteAccount(owner, new AccountDeletion(typedUsername), Cancellation)
        );

    private async Task<CabinetId> CreateCabinet(OwnerId owner, string name)
    {
        var signedIn = host.CurrentOwner.Id;
        host.SignIn(owner);
        var created = (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet(name), Cancellation)
            )
        ).Succeeded();
        host.CurrentOwner.Id = signedIn;
        return created.Id;
    }

    private Task<T> Use<T>(Func<Bottles, Task<T>> use) => host.Use(use);
}
