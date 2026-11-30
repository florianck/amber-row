namespace AmberRow.Application.Tests.Cabinets;

using AmberRow.Application.Auth;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public sealed class CabinetTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private OwnerId? florian;
    private OwnerId? niko;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    private OwnerId Niko =>
        niko ?? throw new InvalidOperationException("Niko registers before each test.");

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
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_new_Owner_has_no_Cabinet_until_they_create_one()
    {
        host.SignIn(Florian);

        Assert.Empty(await Use(cabinets => cabinets.All(Cancellation)));
    }

    [Fact]
    public async Task An_Owner_names_their_first_Cabinet_and_finds_it()
    {
        host.SignIn(Florian);

        var created = (await Create("Zuhause")).Succeeded();

        Assert.Equal("Zuhause", created.Name);
        Assert.Equal(created, (await Find(created.Id)).Succeeded());
        Assert.Equal([created], await Use(cabinets => cabinets.All(Cancellation)));
    }

    [Fact]
    public async Task Cabinet_ids_are_random_version_4_GUIDs()
    {
        host.SignIn(Florian);

        var home = (await Create("Zuhause")).Succeeded();
        var office = (await Create("Büro")).Succeeded();

        Assert.Equal(4, home.Id.Value.Version);
        Assert.Equal(4, office.Id.Value.Version);
        Assert.NotEqual(home.Id, office.Id);
    }

    [Fact]
    public async Task An_Owners_Cabinets_are_listed_by_name()
    {
        host.SignIn(Florian);
        (await Create("Zuhause")).Succeeded();
        (await Create("Büro")).Succeeded();
        (await Create("Ferienhaus")).Succeeded();

        Assert.Equal(
            ["Büro", "Ferienhaus", "Zuhause"],
            (await Use(cabinets => cabinets.All(Cancellation))).Select(cabinet => cabinet.Name),
            StringComparer.Ordinal
        );
    }

    [Theory]
    [InlineData("  Zuhause ", "Zuhause")]
    [InlineData("Bar im Keller", "Bar im Keller")]
    [InlineData(
        "1234567890123456789012345678901234567890",
        "1234567890123456789012345678901234567890"
    )]
    public async Task The_name_is_kept_without_surrounding_spaces(string typed, string kept)
    {
        host.SignIn(Florian);

        Assert.Equal(kept, (await Create(typed)).Succeeded().Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task A_Cabinet_needs_a_name(string typed)
    {
        host.SignIn(Florian);

        Assert.Equal(CabinetsErrors.NameRequired, (await Create(typed)).Failed());
        Assert.Empty(await Use(cabinets => cabinets.All(Cancellation)));
    }

    [Fact]
    public async Task A_name_has_at_most_40_characters()
    {
        host.SignIn(Florian);

        Assert.Equal(
            CabinetsErrors.NameTooLong,
            (await Create("12345678901234567890123456789012345678901")).Failed()
        );
        Assert.Empty(await Use(cabinets => cabinets.All(Cancellation)));
    }

    [Fact]
    public async Task An_Owner_neither_sees_nor_finds_another_Owners_Cabinet()
    {
        host.SignIn(Florian);
        var florians = (await Create("Zuhause")).Succeeded();

        host.SignIn(Niko);
        var nikos = (await Create("Büro")).Succeeded();

        Assert.Equal([nikos], await Use(cabinets => cabinets.All(Cancellation)));
        Assert.Equal(CabinetsErrors.NotFound, (await Find(florians.Id)).Failed());

        host.SignIn(Florian);
        Assert.Equal([florians], await Use(cabinets => cabinets.All(Cancellation)));
        Assert.Equal(CabinetsErrors.NotFound, (await Find(nikos.Id)).Failed());
    }

    [Fact]
    public async Task Without_a_signed_in_Owner_no_Cabinet_is_found()
    {
        host.SignIn(Florian);
        var home = (await Create("Zuhause")).Succeeded();

        host.SignOut();

        Assert.Empty(await Use(cabinets => cabinets.All(Cancellation)));
        Assert.Equal(CabinetsErrors.NotFound, (await Find(home.Id)).Failed());
    }

    [Fact]
    public async Task An_unknown_Cabinet_is_not_found()
    {
        host.SignIn(Florian);

        Assert.Equal(CabinetsErrors.NotFound, (await Find(new CabinetId(Guid.NewGuid()))).Failed());
    }

    [Fact]
    public async Task Deleting_an_account_removes_the_Owners_Cabinets_and_no_one_elses()
    {
        host.SignIn(Florian);
        (await Create("Zuhause")).Succeeded();
        (await Create("Büro")).Succeeded();
        host.SignIn(Niko);
        var nikos = (await Create("Zuhause")).Succeeded();

        host.SignIn(Florian);
        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal(["florian:0", "niko:1"], await CabinetCountsPerOwner());
        host.SignIn(Niko);
        Assert.Equal([nikos], await Use(cabinets => cabinets.All(Cancellation)));
    }

    [Fact]
    public async Task A_failing_reaction_to_the_deletion_keeps_the_Owners_Cabinets()
    {
        host.SignIn(Florian);
        var home = (await Create("Zuhause")).Succeeded();
        host.DomainEvents.FailWith(new InvalidOperationException("A reaction failed."));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            DeleteAccount(Florian, "florian")
        );

        Assert.Equal([home], await Use(cabinets => cabinets.All(Cancellation)));
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<CabinetSummary>> Create(string name) =>
        Use(cabinets => cabinets.Create(new NewCabinet(name), Cancellation));

    private Task<Result<CabinetSummary>> Find(CabinetId id) =>
        Use(cabinets => cabinets.Find(id, Cancellation));

    private Task<Result> DeleteAccount(OwnerId owner, string typedUsername) =>
        host.Use<Auth, Result>(auth =>
            auth.DeleteAccount(owner, new AccountDeletion(typedUsername), Cancellation)
        );

    private async Task<IReadOnlyList<string>> CabinetCountsPerOwner()
    {
        var counts = new List<string>();
        foreach (var (name, owner) in new[] { ("florian", Florian), ("niko", Niko) })
        {
            host.SignIn(owner);
            counts.Add($"{name}:{(await Use(cabinets => cabinets.All(Cancellation))).Count}");
        }

        return counts;
    }

    private Task<T> Use<T>(Func<Cabinets, Task<T>> use) => host.Use(use);
}
