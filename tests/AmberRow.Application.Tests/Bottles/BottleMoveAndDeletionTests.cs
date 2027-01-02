namespace AmberRow.Application.Tests.Bottles;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleMoveAndDeletionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private OwnerId? florian;
    private CabinetId? home;
    private CabinetId? office;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private CabinetId Home =>
        home ?? throw new InvalidOperationException("Florian's Cabinets exist before each test.");

    private CabinetId Office =>
        office ?? throw new InvalidOperationException("Florian's Cabinets exist before each test.");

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
        home = await CreateCabinet("Zuhause");
        office = await CreateCabinet("Büro");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_moves_a_Bottle_from_home_to_the_office()
    {
        var added = (await Add(Metaxa)).Succeeded();

        var moved = (await Edit(added.Id, new BottleChanges { Cabinet = Office })).Succeeded();

        Assert.Equal(Office, moved.Cabinet);
        Assert.Equal(Office, (await Find(added.Id)).Succeeded().Cabinet);
        Assert.Empty((await InCabinet(Home)).Succeeded());
        Assert.Equal(added.Id, Assert.Single((await InCabinet(Office)).Succeeded()).Id);
    }

    [Fact]
    public async Task A_move_keeps_every_detail_and_may_come_with_other_changes()
    {
        var added = (await Add(Metaxa)).Succeeded();

        var moved = (
            await Edit(
                added.Id,
                new BottleChanges
                {
                    Cabinet = Office,
                    Draft = Metaxa with { Name = "Metaxa 7 Stars" },
                    Finished = true,
                }
            )
        ).Succeeded();

        Assert.Equal(
            added with
            {
                Cabinet = Office,
                Name = "Metaxa 7 Stars",
                Finished = true,
                OnMenu = false,
                Texts = [],
                Proofs = [],
            },
            moved with
            {
                Texts = [],
                Proofs = [],
            }
        );
        Assert.Equal(added.Texts, moved.Texts);
    }

    [Fact]
    public async Task Moving_a_Bottle_into_its_own_Cabinet_changes_nothing()
    {
        var added = (await Add(Metaxa)).Succeeded();

        var moved = (await Edit(added.Id, new BottleChanges { Cabinet = Home })).Succeeded();

        Assert.Equal(Home, moved.Cabinet);
        Assert.Equal(added.Id, Assert.Single((await InCabinet(Home)).Succeeded()).Id);
    }

    [Fact]
    public async Task A_Bottle_never_moves_into_another_Owners_Cabinet()
    {
        var added = (await Add(Metaxa)).Succeeded();
        var (_, nikos) = await NikoWithACabinet();
        host.SignIn(Florian);

        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            (
                await Edit(
                    added.Id,
                    new BottleChanges
                    {
                        Cabinet = nikos,
                        Draft = Metaxa with { Name = "Meins" },
                        OffMenu = true,
                    }
                )
            ).Failed()
        );

        var found = (await Find(added.Id)).Succeeded();
        Assert.Equal(Home, found.Cabinet);
        Assert.Equal(("Metaxa 12 Stars", false), (found.Name, found.OffMenu));
    }

    [Fact]
    public async Task A_Bottle_never_moves_into_an_unknown_Cabinet()
    {
        var added = (await Add(Metaxa)).Succeeded();

        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            (
                await Edit(added.Id, new BottleChanges { Cabinet = new CabinetId(Guid.NewGuid()) })
            ).Failed()
        );
        Assert.Equal(Home, (await Find(added.Id)).Succeeded().Cabinet);
    }

    [Fact]
    public async Task A_refused_correction_does_not_move_the_Bottle_either()
    {
        var added = (await Add(Metaxa)).Succeeded();

        Assert.Equal(
            BottlesErrors.NameRequired,
            (
                await Edit(
                    added.Id,
                    new BottleChanges { Cabinet = Office, Draft = Metaxa with { Name = "" } }
                )
            ).Failed()
        );
        Assert.Equal(Home, (await Find(added.Id)).Succeeded().Cabinet);
    }

    [Fact]
    public async Task A_deleted_Bottle_is_gone_from_its_Cabinet()
    {
        var mistake = (await Add(Metaxa)).Succeeded();
        var kept = (await Add(Metaxa with { Name = "Cointreau" })).Succeeded();

        (await Delete(mistake.Id)).Succeeded();

        Assert.Equal(BottlesErrors.NotFound, (await Find(mistake.Id)).Failed());
        Assert.Equal(kept.Id, Assert.Single((await InCabinet(Home)).Succeeded()).Id);
    }

    [Fact]
    public async Task An_unknown_or_already_deleted_Bottle_is_not_deleted()
    {
        var added = (await Add(Metaxa)).Succeeded();
        (await Delete(added.Id)).Succeeded();

        Assert.Equal(BottlesErrors.NotFound, (await Delete(added.Id)).Failed());
        Assert.Equal(BottlesErrors.NotFound, (await Delete(new BottleId(Guid.NewGuid()))).Failed());
    }

    [Fact]
    public async Task An_Owner_cannot_delete_another_Owners_Bottle()
    {
        var florians = (await Add(Metaxa)).Succeeded();
        var (niko, _) = await NikoWithACabinet();

        host.SignIn(niko);
        Assert.Equal(BottlesErrors.NotFound, (await Delete(florians.Id)).Failed());

        host.SignIn(Florian);
        Assert.Equal(florians.Id, (await Find(florians.Id)).Succeeded().Id);
    }

    private async Task<(OwnerId Niko, CabinetId Cabinet)> NikoWithACabinet()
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
        ).Succeeded();
        host.SignIn(niko.Owner.Id);
        return (niko.Owner.Id, await CreateCabinet("Athen"));
    }

    private static readonly BottleDraft Metaxa = new()
    {
        Name = "Metaxa 12 Stars",
        Producer = "Metaxa",
        SpiritCategory = SpiritCategory.BrandyAndCognac,
        Texts =
        [
            new LanguageTexts("de", "Griechischer Brandy.", Nose: null, "Honig", Finish: null),
        ],
    };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private async Task<CabinetId> CreateCabinet(string name) =>
        (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet(name), Cancellation)
            )
        )
            .Succeeded()
            .Id;

    private Task<Result<BottleDetails>> Add(BottleDraft draft) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Add(Home, draft, Cancellation));

    private Task<Result<BottleDetails>> Edit(BottleId id, BottleChanges changes) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Edit(id, changes, Cancellation)
        );

    private Task<Result> Delete(BottleId id) =>
        host.Use<Bottles, Result>(bottles => bottles.Delete(id, Cancellation));

    private Task<Result<BottleDetails>> Find(BottleId id) =>
        host.Use<Bottles, Result<BottleDetails>>(bottles => bottles.Find(id, Cancellation));

    private Task<Result<BottleSummary[]>> InCabinet(CabinetId cabinet) =>
        host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
            bottles.InCabinet(cabinet, Cancellation)
        );
}
