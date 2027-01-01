namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Autofill;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using Npgsql;

public sealed class AccountDeletionTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private OwnerId? florian;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = (
            await Use(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration("florian", Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_deletes_their_account_by_typing_their_username()
    {
        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal(AuthErrors.CredentialsWrong, (await SignIn("florian")).Failed());
        Assert.Equal(
            AuthErrors.OwnerUnknown,
            (await Use(auth => auth.Me(Florian, Cancellation))).Failed()
        );
    }

    [Theory]
    [InlineData("")]
    [InlineData("Florian")]
    [InlineData("florian ")]
    [InlineData("niko")]
    public async Task Without_their_exact_username_the_account_stays(string typed)
    {
        Assert.Equal(
            AuthErrors.DeletionNotConfirmed,
            (await DeleteAccount(Florian, typed)).Failed()
        );

        (await SignIn("florian")).Succeeded();
        Assert.Empty(host.DomainEvents.Handled);
    }

    [Fact]
    public async Task An_account_that_is_already_gone_is_unknown()
    {
        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal(AuthErrors.OwnerUnknown, (await DeleteAccount(Florian, "florian")).Failed());
    }

    [Fact]
    public async Task Once_the_last_Owner_is_gone_the_bootstrap_code_registers_a_first_Owner_again()
    {
        (await DeleteAccount(Florian, "florian")).Succeeded();

        var anna = (
            await Use(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration("anna", Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        ).Succeeded();

        Assert.Equal(anna.Owner.Id, (await SignIn("anna")).Succeeded());
    }

    [Fact]
    public async Task The_Owners_open_Invitations_go_with_them()
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;

        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal(AuthErrors.InvitationUnknown, (await RegisterInvited("niko", token)).Failed());
    }

    [Fact]
    public async Task An_Owner_sees_who_invited_them()
    {
        var invitation = (await Invite(Florian)).Succeeded();
        var niko = (await RegisterInvited("niko", invitation.Token.Value)).Succeeded().Owner.Id;

        Assert.Equal(
            [new ReceivedInvitation(invitation.Id, "florian")],
            await Use(auth => auth.ReceivedInvitations(niko, Cancellation))
        );
        Assert.Empty(await Use(auth => auth.ReceivedInvitations(Florian, Cancellation)));
    }

    [Fact]
    public async Task An_Invitation_whose_sender_deleted_their_account_names_no_sender()
    {
        var invitation = (await Invite(Florian)).Succeeded();
        var niko = (await RegisterInvited("niko", invitation.Token.Value)).Succeeded().Owner.Id;

        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal(
            [new ReceivedInvitation(invitation.Id, Sender: null)],
            await Use(auth => auth.ReceivedInvitations(niko, Cancellation))
        );
    }

    [Fact]
    public async Task An_Invitation_whose_accepter_deleted_their_account_names_no_accepter()
    {
        var invitation = (await Invite(Florian)).Succeeded();
        var niko = (await RegisterInvited("niko", invitation.Token.Value)).Succeeded().Owner.Id;

        (await DeleteAccount(niko, "niko")).Succeeded();

        var accepted = Assert.Single(await Use(auth => auth.Invitations(Florian, Cancellation)));
        Assert.Equal(InvitationStatus.Accepted, accepted.Status);
        Assert.Null(accepted.Accepter);
    }

    [Fact]
    public async Task Nothing_about_a_deleted_Owner_remains()
    {
        var accepted = (await Invite(Florian)).Succeeded();
        var niko = (await RegisterInvited("niko", accepted.Token.Value)).Succeeded().Owner.Id;
        var fromNiko = (await Invite(niko)).Succeeded();
        (await RegisterInvited("anna", fromNiko.Token.Value)).Succeeded();
        (await Invite(Florian)).Succeeded();
        (await Withdraw(Florian, (await Invite(Florian)).Succeeded().Id)).Succeeded();
        var florians = await AddBottle(Florian, await CreateCabinet(Florian, "Zuhause"));
        var nikos = await AddBottle(niko, await CreateCabinet(niko, "Büro"));
        await UseAutofill(Florian);
        await UseAutofill(niko);

        (await DeleteAccount(niko, "niko")).Succeeded();
        (await DeleteAccount(Florian, "florian")).Succeeded();

        var stored = await EverythingStored();
        Assert.DoesNotContain(Florian.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(niko.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(accepted.Id.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(florians.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain(nikos.Value.ToString(), stored, StringComparison.Ordinal);
        Assert.DoesNotContain("Karamell", stored, StringComparison.Ordinal);
        Assert.Contains(fromNiko.Id.Value.ToString(), stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_deletion_raises_OwnerDeleted_inside_its_transaction()
    {
        (await DeleteAccount(Florian, "florian")).Succeeded();

        Assert.Equal([new OwnerDeleted(Florian)], host.DomainEvents.Handled);
    }

    [Fact]
    public async Task A_failing_OwnerDeleted_handler_rolls_the_whole_deletion_back()
    {
        var accepted = (await Invite(Florian)).Succeeded();
        var niko = (await RegisterInvited("niko", accepted.Token.Value)).Succeeded().Owner.Id;
        var open = (await Invite(Florian)).Succeeded();
        host.DomainEvents.FailWith(new InvalidOperationException("A reaction failed."));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            DeleteAccount(Florian, "florian")
        );

        (await SignIn("florian")).Succeeded();
        Assert.Equal(
            [accepted.Id, open.Id],
            (await Use(auth => auth.Invitations(Florian, Cancellation))).Select(sent => sent.Id)
        );
        Assert.Equal(
            [new ReceivedInvitation(accepted.Id, "florian")],
            await Use(auth => auth.ReceivedInvitations(niko, Cancellation))
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result> DeleteAccount(OwnerId owner, string typedUsername) =>
        Use(auth => auth.DeleteAccount(owner, new AccountDeletion(typedUsername), Cancellation));

    private Task<Result<NewInvitation>> Invite(OwnerId sender) =>
        Use(auth => auth.Invite(sender, Cancellation));

    private Task<Result<InvitationId>> Withdraw(OwnerId sender, InvitationId invitation) =>
        Use(auth => auth.WithdrawInvitation(sender, invitation, Cancellation));

    private Task<Result<RegisteredOwner>> RegisterInvited(string username, string token) =>
        Use(auth =>
            auth.RegisterInvitedOwner(
                new InvitedOwnerRegistration(username, Password, token),
                Cancellation
            )
        );

    private Task<Result<OwnerId>> SignIn(string username) =>
        Use(auth => auth.SignIn(new Credentials(username, Password), Cancellation));

    private Task<T> Use<T>(Func<Auth, Task<T>> use) => host.Use(use);

    private async Task<CabinetId> CreateCabinet(OwnerId owner, string name)
    {
        host.SignIn(owner);
        return (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet(name), Cancellation)
            )
        )
            .Succeeded()
            .Id;
    }

    private async Task<BottleId> AddBottle(OwnerId owner, CabinetId cabinet)
    {
        host.SignIn(owner);
        return (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Add(
                    cabinet,
                    new BottleDraft
                    {
                        Name = "Metaxa 12 Stars",
                        SpiritCategory = SpiritCategory.BrandyAndCognac,
                        Texts = [new LanguageTexts("de", "Weich", "Honig", "Karamell", "Warm")],
                    },
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Id;
    }

    private async Task UseAutofill(OwnerId owner)
    {
        host.SignIn(owner);
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, Cancellation)
            )
        ).Succeeded();
        (
            await host.Use<Autofill, Result<AutofillSuggestion>>(autofill =>
                autofill.Suggest([photo], labelOnly: false, Cancellation)
            )
        ).Succeeded();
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
}
