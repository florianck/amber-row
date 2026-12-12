namespace AmberRow.Application.Tests.Cabinets;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Cabinets.Events;
using Npgsql;

public sealed class CabinetDeletionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private OwnerId? florian;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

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
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_deletes_a_Cabinet_and_keeps_their_others()
    {
        var home = await CreateCabinet("Zuhause");
        var office = await CreateCabinet("Büro");

        (await Delete(home)).Succeeded();

        Assert.Equal(CabinetsErrors.NotFound, (await FindCabinet(home)).Failed());
        Assert.Equal(
            [new CabinetSummary(office, "Büro")],
            await UseCabinets(cabinets => cabinets.All(Cancellation))
        );
    }

    [Fact]
    public async Task The_Cabinets_Bottles_and_their_texts_go_with_it_and_no_other_Cabinets()
    {
        var home = await CreateCabinet("Zuhause");
        var office = await CreateCabinet("Büro");
        var metaxa = await AddBottle(home, "Metaxa 12 Stars", palate: "Karamell");
        var talisker = await AddBottle(home, "Talisker 10", palate: "Torfrauch");
        var hennessy = await AddBottle(office, "Hennessy VSOP", palate: "Vanille");

        (await Delete(home)).Succeeded();

        Assert.Equal(BottlesErrors.NotFound, (await FindBottle(metaxa)).Failed());
        Assert.Equal(BottlesErrors.NotFound, (await FindBottle(talisker)).Failed());
        Assert.Equal(BottlesErrors.CabinetNotFound, (await InCabinet(home)).Failed());
        Assert.Equal([hennessy], (await InCabinet(office)).Succeeded().Select(bottle => bottle.Id));
        Assert.Equal(
            "Vanille",
            Assert.Single((await FindBottle(hennessy)).Succeeded().Texts).Palate
        );
        var stored = await EverythingStored();
        Assert.DoesNotContain(home.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(metaxa.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(talisker.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain("Karamell", stored, StringComparison.Ordinal);
        Assert.DoesNotContain("Torfrauch", stored, StringComparison.Ordinal);
        Assert.Contains("Vanille", stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_deletion_raises_CabinetDeleted_inside_its_transaction()
    {
        var home = await CreateCabinet("Zuhause");

        (await Delete(home)).Succeeded();

        Assert.Equal([new CabinetDeleted(home)], host.DomainEvents.Handled);
    }

    [Fact]
    public async Task A_failing_reaction_to_the_deletion_keeps_the_Cabinet_and_its_Bottles()
    {
        var home = await CreateCabinet("Zuhause");
        var metaxa = await AddBottle(home, "Metaxa 12 Stars", palate: "Karamell");
        host.DomainEvents.FailWith(new InvalidOperationException("A reaction failed."));

        await Assert.ThrowsAsync<InvalidOperationException>(() => Delete(home));

        Assert.Equal(new CabinetSummary(home, "Zuhause"), (await FindCabinet(home)).Succeeded());
        Assert.Equal([metaxa], (await InCabinet(home)).Succeeded().Select(bottle => bottle.Id));
        Assert.Equal(
            "Karamell",
            Assert.Single((await FindBottle(metaxa)).Succeeded().Texts).Palate
        );
    }

    [Fact]
    public async Task An_Owner_cannot_delete_a_Cabinet_they_are_not_a_Member_of()
    {
        var home = await CreateCabinet("Zuhause");
        var metaxa = await AddBottle(home, "Metaxa 12 Stars", palate: "Karamell");
        var niko = await RegisterNiko();
        host.DomainEvents.Reset();

        host.SignIn(niko);
        Assert.Equal(CabinetsErrors.NotFound, (await Delete(home)).Failed());

        host.SignIn(Florian);
        Assert.Equal(new CabinetSummary(home, "Zuhause"), (await FindCabinet(home)).Succeeded());
        Assert.Equal([metaxa], (await InCabinet(home)).Succeeded().Select(bottle => bottle.Id));
        Assert.Empty(host.DomainEvents.Handled);
    }

    [Fact]
    public async Task An_unknown_Cabinet_cannot_be_deleted()
    {
        Assert.Equal(
            CabinetsErrors.NotFound,
            (await Delete(new CabinetId(Guid.NewGuid()))).Failed()
        );
        Assert.Empty(host.DomainEvents.Handled);
    }

    [Fact]
    public async Task A_deleted_Cabinet_cannot_be_deleted_again()
    {
        var home = await CreateCabinet("Zuhause");
        (await Delete(home)).Succeeded();

        Assert.Equal(CabinetsErrors.NotFound, (await Delete(home)).Failed());
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result> Delete(CabinetId cabinet) =>
        UseCabinets(cabinets => cabinets.Delete(cabinet, Cancellation));

    private Task<Result<CabinetSummary>> FindCabinet(CabinetId cabinet) =>
        UseCabinets(cabinets => cabinets.Find(cabinet, Cancellation));

    private Task<Result<BottleDetails>> FindBottle(BottleId bottle) =>
        UseBottles(bottles => bottles.Find(bottle, Cancellation));

    private Task<Result<BottleSummary[]>> InCabinet(CabinetId cabinet) =>
        UseBottles(bottles => bottles.InCabinet(cabinet, Cancellation));

    private async Task<CabinetId> CreateCabinet(string name) =>
        (await UseCabinets(cabinets => cabinets.Create(new NewCabinet(name), Cancellation)))
            .Succeeded()
            .Id;

    private async Task<BottleId> AddBottle(CabinetId cabinet, string name, string palate) =>
        (
            await UseBottles(bottles =>
                bottles.Add(
                    cabinet,
                    new BottleDraft
                    {
                        Name = name,
                        SpiritCategory = SpiritCategory.Whisky,
                        Texts =
                        [
                            new LanguageTexts(
                                "de",
                                Description: null,
                                Nose: null,
                                palate,
                                Finish: null
                            ),
                        ],
                    },
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Id;

    private async Task<OwnerId> RegisterNiko()
    {
        var invitation = (
            await host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(Florian, Cancellation))
        ).Succeeded();
        return (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterInvitedOwner(
                    new InvitedOwnerRegistration("niko", Password, invitation.Token.Value),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
    }

    private async Task<string> EverythingStored()
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            """
            SELECT string_agg(
                query_to_xml(format('SELECT * FROM %I', tablename), true, false, '')::text,
                E'\n'
            )
            FROM pg_tables
            WHERE schemaname = 'public'
            """,
            connection
        );
        return (string?)await command.ExecuteScalarAsync(Cancellation) ?? "";
    }

    private Task<T> UseCabinets<T>(Func<Cabinets, Task<T>> use) => host.Use(use);

    private Task<T> UseBottles<T>(Func<Bottles, Task<T>> use) => host.Use(use);
}
