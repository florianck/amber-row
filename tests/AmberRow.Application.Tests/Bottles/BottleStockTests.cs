namespace AmberRow.Application.Tests.Bottles;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleStockTests(AmberRowTestHost host) : IAsyncLifetime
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
    public async Task A_new_Bottle_has_a_Stock_of_1()
    {
        var added = (await Add(Metaxa)).Succeeded();

        Assert.Equal(1, added.Stock);
    }

    [Fact]
    public async Task Opening_the_next_bottle_keeps_the_lowered_Stock_and_the_Bottle_on_the_Menu()
    {
        var added = (await Add(Metaxa with { Stock = 4 })).Succeeded();

        (await Edit(added.Id, new BottleChanges { OpenNext = true })).Succeeded();

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal((3, false, true), (found.Stock, found.Finished, found.OnMenu));
    }

    [Fact]
    public async Task A_Bottle_with_a_next_bottle_left_is_not_Finished()
    {
        var added = (await Add(Metaxa with { Stock = 2 })).Succeeded();

        Assert.Equal(
            BottlesErrors.NextBottleLeft,
            (await Edit(added.Id, new BottleChanges { Finished = true })).Failed()
        );
        Assert.False((await Find(added.Id)).Succeeded().Finished);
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
}
