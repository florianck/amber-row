namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using Npgsql;

public sealed class InvitationTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";
    private static readonly TimeSpan SevenDays = TimeSpan.FromDays(7);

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
    public async Task A_friend_registers_with_an_Invitation_and_its_sender_sees_them_as_the_accepter()
    {
        var invitation = (await Invite(Florian)).Succeeded();

        var niko = (await RegisterInvited("niko", invitation.Token.Value)).Succeeded();

        Assert.Equal("niko", niko.Owner.Username);
        Assert.Matches("^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$", niko.RecoveryCode.Value);
        Assert.Equal(niko.Owner.Id, (await SignIn("niko")).Succeeded());
        var accepted = Assert.Single(await InvitationsOf(Florian));
        Assert.Equal(
            new InvitationSummary(
                invitation.Id,
                InvitationStatus.Accepted,
                FakeClock.Start + SevenDays,
                "niko"
            ),
            accepted
        );
    }

    [Fact]
    public async Task An_open_Invitation_is_listed_with_its_expiry_and_no_accepter()
    {
        host.Clock.Advance(TimeSpan.FromHours(3));

        var invitation = (await Invite(Florian)).Succeeded();

        Assert.Equal(FakeClock.Start + TimeSpan.FromHours(3) + SevenDays, invitation.ExpiresAt);
        Assert.Equal(
            [
                new InvitationSummary(
                    invitation.Id,
                    InvitationStatus.Open,
                    invitation.ExpiresAt,
                    Accepter: null
                ),
            ],
            await InvitationsOf(Florian)
        );
    }

    [Fact]
    public async Task The_token_is_stored_only_as_its_hash()
    {
        var token = (await Invite(Florian)).Succeeded().Token;

        var stored = await EverythingStoredAboutInvitations();

        Assert.DoesNotContain(token.Value, stored, StringComparison.OrdinalIgnoreCase);
        Assert.Contains(token.Hash().Value, stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_Invitation_registers_only_one_Owner()
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;
        (await RegisterInvited("niko", token)).Succeeded();

        Assert.Equal(AuthErrors.InvitationUsed, (await RegisterInvited("anna", token)).Failed());
        Assert.Equal(AuthErrors.CredentialsWrong, (await SignIn("anna")).Failed());
    }

    [Fact]
    public async Task Of_simultaneous_registrations_with_one_Invitation_only_one_succeeds()
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;

        var registrations = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(number => RegisterInvited($"friend{number}", token))
        );

        Assert.Equal(1, registrations.Count(registration => registration.IsSuccess));
        Assert.All(registrations.Where(registration => !registration.IsSuccess), registration =>
            Assert.Equal(AuthErrors.InvitationUsed, registration.Failed())
        );
    }

    [Fact]
    public async Task An_Invitation_is_valid_for_seven_days()
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;

        host.Clock.Advance(SevenDays - TimeSpan.FromSeconds(1));

        Assert.Equal("niko", (await RegisterInvited("niko", token)).Succeeded().Owner.Username);
    }

    [Fact]
    public async Task An_expired_Invitation_registers_nobody_and_leaves_the_list()
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;

        host.Clock.Advance(SevenDays);

        Assert.Equal(AuthErrors.InvitationExpired, (await RegisterInvited("niko", token)).Failed());
        Assert.Empty(await InvitationsOf(Florian));
    }

    [Fact]
    public async Task A_withdrawn_Invitation_registers_nobody_and_leaves_the_list()
    {
        var invitation = (await Invite(Florian)).Succeeded();

        (await Withdraw(Florian, invitation.Id)).Succeeded();

        Assert.Equal(
            AuthErrors.InvitationWithdrawn,
            (await RegisterInvited("niko", invitation.Token.Value)).Failed()
        );
        Assert.Empty(await InvitationsOf(Florian));
    }

    [Fact]
    public async Task A_token_nobody_sent_registers_nobody()
    {
        (await Invite(Florian)).Succeeded();

        Assert.Equal(
            AuthErrors.InvitationUnknown,
            (await RegisterInvited("niko", InvitationToken.Generate().Value)).Failed()
        );
    }

    [Fact]
    public async Task An_Owner_has_at_most_three_open_Invitations()
    {
        for (var sent = 0; sent < 3; sent++)
        {
            (await Invite(Florian)).Succeeded();
        }

        Assert.Equal(AuthErrors.InvitationLimitReached, (await Invite(Florian)).Failed());
        Assert.Equal(3, (await InvitationsOf(Florian)).Count);
    }

    [Fact]
    public async Task Of_simultaneous_Invitations_no_more_than_three_are_created()
    {
        var invitations = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => Invite(Florian)));

        Assert.Equal(3, invitations.Count(invitation => invitation.IsSuccess));
        Assert.Equal(3, (await InvitationsOf(Florian)).Count);
    }

    [Fact]
    public async Task Accepted_withdrawn_and_expired_Invitations_no_longer_count_as_open()
    {
        var accepted = (await Invite(Florian)).Succeeded();
        var withdrawn = (await Invite(Florian)).Succeeded();
        (await Invite(Florian)).Succeeded();
        (await RegisterInvited("niko", accepted.Token.Value)).Succeeded();
        (await Withdraw(Florian, withdrawn.Id)).Succeeded();
        (await Invite(Florian)).Succeeded();
        (await Invite(Florian)).Succeeded();
        Assert.Equal(AuthErrors.InvitationLimitReached, (await Invite(Florian)).Failed());

        host.Clock.Advance(SevenDays);

        (await Invite(Florian)).Succeeded();
    }

    [Fact]
    public async Task Every_Owner_has_their_own_three_open_Invitations_and_list()
    {
        var niko = (await RegisterInvited("niko", (await Invite(Florian)).Succeeded().Token.Value))
            .Succeeded()
            .Owner.Id;
        (await Invite(Florian)).Succeeded();
        (await Invite(Florian)).Succeeded();
        (await Invite(Florian)).Succeeded();

        var fromNiko = (await Invite(niko)).Succeeded();

        Assert.Equal(fromNiko.Id, Assert.Single(await InvitationsOf(niko)).Id);
        Assert.Equal(4, (await InvitationsOf(Florian)).Count);
    }

    [Fact]
    public async Task Only_the_sender_withdraws_an_Invitation()
    {
        var niko = (await RegisterInvited("niko", (await Invite(Florian)).Succeeded().Token.Value))
            .Succeeded()
            .Owner.Id;
        var invitation = (await Invite(Florian)).Succeeded();

        Assert.Equal(AuthErrors.InvitationNotFound, (await Withdraw(niko, invitation.Id)).Failed());
        Assert.Equal(
            AuthErrors.InvitationNotFound,
            (await Withdraw(Florian, new InvitationId(Guid.NewGuid()))).Failed()
        );
        (await RegisterInvited("anna", invitation.Token.Value)).Succeeded();
    }

    [Fact]
    public async Task Only_an_open_Invitation_can_be_withdrawn()
    {
        var accepted = (await Invite(Florian)).Succeeded();
        (await RegisterInvited("niko", accepted.Token.Value)).Succeeded();
        var expired = (await Invite(Florian)).Succeeded();
        host.Clock.Advance(SevenDays);

        Assert.Equal(AuthErrors.InvitationNotOpen, (await Withdraw(Florian, accepted.Id)).Failed());
        Assert.Equal(AuthErrors.InvitationNotOpen, (await Withdraw(Florian, expired.Id)).Failed());
        Assert.Equal(InvitationStatus.Accepted, Assert.Single(await InvitationsOf(Florian)).Status);
    }

    [Theory]
    [InlineData("fl", Password, "auth.username-invalid")]
    [InlineData("niko", "too short", "auth.password-too-short")]
    [InlineData("Florian", Password, "auth.username-taken")]
    public async Task A_refused_registration_leaves_the_Invitation_open(
        string username,
        string password,
        string code
    )
    {
        var token = (await Invite(Florian)).Succeeded().Token.Value;

        Assert.Equal(code, (await RegisterInvited(username, token, password)).Failed().Code);

        Assert.Equal(InvitationStatus.Open, Assert.Single(await InvitationsOf(Florian)).Status);
        (await RegisterInvited("niko", token)).Succeeded();
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<NewInvitation>> Invite(OwnerId sender) =>
        Use(auth => auth.Invite(sender, Cancellation));

    private Task<IReadOnlyList<InvitationSummary>> InvitationsOf(OwnerId sender) =>
        Use(auth => auth.Invitations(sender, Cancellation));

    private Task<Result<InvitationId>> Withdraw(OwnerId sender, InvitationId invitation) =>
        Use(auth => auth.WithdrawInvitation(sender, invitation, Cancellation));

    private Task<Result<RegisteredOwner>> RegisterInvited(
        string username,
        string token,
        string password = Password
    ) =>
        Use(auth =>
            auth.RegisterInvitedOwner(
                new InvitedOwnerRegistration(username, password, token),
                Cancellation
            )
        );

    private Task<Result<OwnerId>> SignIn(string username) =>
        Use(auth => auth.SignIn(new Credentials(username, Password), Cancellation));

    private Task<T> Use<T>(Func<Auth, Task<T>> use) => host.Use(use);

    private async Task<string> EverythingStoredAboutInvitations()
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            "SELECT coalesce(json_agg(invitations)::text, '') FROM invitations",
            connection
        );
        return (string?)await command.ExecuteScalarAsync(Cancellation) ?? "";
    }
}
