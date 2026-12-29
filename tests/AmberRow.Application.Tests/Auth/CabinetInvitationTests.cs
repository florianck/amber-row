namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets;
using Microsoft.Extensions.DependencyInjection;

public sealed class CabinetInvitationTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);

    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
        host.DomainEvents.Reset();
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_existing_Owner_accepts_a_Cabinet_Invitation_and_becomes_a_Member()
    {
        var invitation = (await club.InviteInto(florian, home)).Succeeded();

        Assert.Equal(home, (await club.Accept(niko, invitation.Token.Value)).Succeeded());

        Assert.Equal([new CabinetSummary(home, "Zuhause")], await club.CabinetsOf(niko));
        Assert.Equal(
            [new InvitationAccepted(invitation.Id, florian, niko, home)],
            host.DomainEvents.Handled
        );
    }

    [Fact]
    public async Task The_sender_sees_each_Cabinet_Invitation_with_its_Cabinet_and_accepter()
    {
        var open = (await club.InviteInto(florian, home)).Succeeded();
        host.Clock.Advance(TimeSpan.FromMinutes(1));
        var accepted = (await club.InviteInto(florian, home)).Succeeded();
        host.Clock.Advance(TimeSpan.FromMinutes(1));
        var plain = (await club.Invite(florian)).Succeeded();
        (await club.Accept(niko, accepted.Token.Value)).Succeeded();

        Assert.Equal(
            [
                (open.Id, InvitationStatus.Open, null, (CabinetId?)home, "Zuhause"),
                (accepted.Id, InvitationStatus.Accepted, "niko", home, "Zuhause"),
                (plain.Id, InvitationStatus.Open, null, null, null),
            ],
            (await club.InvitationsOf(florian))
                .Where(sent => sent.Id == open.Id || sent.Id == accepted.Id || sent.Id == plain.Id)
                .Select(sent =>
                    (sent.Id, sent.Status, sent.Accepter, sent.Cabinet, sent.CabinetName)
                )
        );
    }

    [Fact]
    public async Task Only_a_Member_sends_a_Cabinet_Invitation()
    {
        Assert.Equal(AuthErrors.CabinetNotFound, (await club.InviteInto(niko, home)).Failed());
        Assert.Equal(
            AuthErrors.CabinetNotFound,
            (await club.InviteInto(florian, new CabinetId(Guid.NewGuid()))).Failed()
        );
        Assert.Empty(await club.InvitationsOf(niko));
    }

    [Fact]
    public async Task Cabinet_Invitations_share_the_limit_of_three_open_Invitations()
    {
        (await club.InviteInto(florian, home)).Succeeded();
        (await club.Invite(florian)).Succeeded();
        (await club.InviteInto(florian, await club.CreateCabinet(florian, "Büro"))).Succeeded();

        Assert.Equal(
            AuthErrors.InvitationLimitReached,
            (await club.InviteInto(florian, home)).Failed()
        );
        Assert.Equal(AuthErrors.InvitationLimitReached, (await club.Invite(florian)).Failed());
    }

    [Fact]
    public async Task Anyone_with_the_link_looks_up_who_invites_into_which_Cabinet()
    {
        var cabinetInvitation = (await club.InviteInto(florian, home)).Succeeded();
        var plain = (await club.Invite(florian)).Succeeded();

        Assert.Equal(
            new InvitationLookup("florian", "Zuhause", InvitationStatus.Open),
            (await club.LookUp(cabinetInvitation.Token.Value)).Succeeded()
        );
        Assert.Equal(
            new InvitationLookup("florian", CabinetName: null, InvitationStatus.Open),
            (await club.LookUp(plain.Token.Value)).Succeeded()
        );
        Assert.Equal(AuthErrors.InvitationUnknown, (await club.LookUp("not-a-token")).Failed());
    }

    [Fact]
    public async Task The_lookup_tells_an_expired_withdrawn_or_used_link_apart()
    {
        var used = (await club.InviteInto(florian, home)).Succeeded();
        (await club.Accept(niko, used.Token.Value)).Succeeded();
        var withdrawn = (await club.InviteInto(florian, home)).Succeeded();
        (await Withdraw(florian, withdrawn.Id)).Succeeded();
        var expired = (await club.InviteInto(florian, home)).Succeeded();
        host.Clock.Advance(Invitation.Lifetime);

        Assert.Equal(
            InvitationStatus.Accepted,
            (await club.LookUp(used.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            InvitationStatus.Withdrawn,
            (await club.LookUp(withdrawn.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            InvitationStatus.Expired,
            (await club.LookUp(expired.Token.Value)).Succeeded().Status
        );
    }

    [Fact]
    public async Task A_Cabinet_Invitation_is_used_only_once()
    {
        var anna = await club.RegisterInvited(florian, "anna");
        var invitation = (await club.InviteInto(florian, home)).Succeeded();
        (await club.Accept(niko, invitation.Token.Value)).Succeeded();

        Assert.Equal(
            AuthErrors.InvitationUsed,
            (await club.Accept(anna, invitation.Token.Value)).Failed()
        );
        Assert.Empty(await club.CabinetsOf(anna));
    }

    [Fact]
    public async Task An_expired_or_withdrawn_Cabinet_Invitation_is_refused()
    {
        var withdrawn = (await club.InviteInto(florian, home)).Succeeded();
        (await Withdraw(florian, withdrawn.Id)).Succeeded();
        var expired = (await club.InviteInto(florian, home)).Succeeded();
        host.Clock.Advance(Invitation.Lifetime);

        Assert.Equal(
            AuthErrors.InvitationWithdrawn,
            (await club.Accept(niko, withdrawn.Token.Value)).Failed()
        );
        Assert.Equal(
            AuthErrors.InvitationExpired,
            (await club.Accept(niko, expired.Token.Value)).Failed()
        );
        Assert.Equal(
            AuthErrors.InvitationUnknown,
            (await club.Accept(niko, "not-a-token")).Failed()
        );
        Assert.Empty(await club.CabinetsOf(niko));
    }

    [Fact]
    public async Task A_plain_Invitation_cannot_be_accepted_by_an_existing_Owner()
    {
        var plain = (await club.Invite(florian)).Succeeded();

        Assert.Equal(
            AuthErrors.InvitationWithoutCabinet,
            (await club.Accept(niko, plain.Token.Value)).Failed()
        );
        Assert.Equal(
            InvitationStatus.Open,
            (await club.LookUp(plain.Token.Value)).Succeeded().Status
        );
    }

    [Fact]
    public async Task A_Member_opening_a_link_into_their_Cabinet_just_opens_it_without_using_the_link()
    {
        await club.Join(florian, home, niko);
        var invitation = (await club.InviteInto(florian, home)).Succeeded();
        host.DomainEvents.Reset();

        Assert.Equal(home, (await club.Accept(niko, invitation.Token.Value)).Succeeded());
        Assert.Equal(home, (await club.Accept(florian, invitation.Token.Value)).Succeeded());

        Assert.Equal(
            InvitationStatus.Open,
            (await club.LookUp(invitation.Token.Value)).Succeeded().Status
        );
        Assert.Empty(host.DomainEvents.Handled);
    }

    [Fact]
    public async Task Deleting_the_Cabinet_withdraws_its_open_Cabinet_Invitations()
    {
        await club.Join(florian, home, niko);
        var florians = (await club.InviteInto(florian, home)).Succeeded();
        var nikos = (await club.InviteInto(niko, home)).Succeeded();
        var office = await club.CreateCabinet(florian, "Büro");
        var intoOffice = (await club.InviteInto(florian, office)).Succeeded();

        (await club.DeleteCabinet(niko, home)).Succeeded();

        Assert.Equal(
            InvitationStatus.Withdrawn,
            (await club.LookUp(florians.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            InvitationStatus.Withdrawn,
            (await club.LookUp(nikos.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            new InvitationLookup("florian", "Büro", InvitationStatus.Open),
            (await club.LookUp(intoOffice.Token.Value)).Succeeded()
        );
        var anna = await club.RegisterInvited(florian, "anna");
        Assert.Equal(
            AuthErrors.InvitationWithdrawn,
            (await club.Accept(anna, florians.Token.Value)).Failed()
        );
    }

    [Fact]
    public async Task Leaving_withdraws_the_leavers_open_Cabinet_Invitations_and_nobody_elses()
    {
        await club.Join(florian, home, niko);
        var florians = (await club.InviteInto(florian, home)).Succeeded();
        var nikos = (await club.InviteInto(niko, home)).Succeeded();
        var office = await club.CreateCabinet(niko, "Büro");
        var intoOffice = (await club.InviteInto(niko, office)).Succeeded();

        (await club.EndMembership(niko, home, niko)).Succeeded();

        Assert.Equal(
            InvitationStatus.Withdrawn,
            (await club.LookUp(nikos.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            InvitationStatus.Open,
            (await club.LookUp(florians.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            InvitationStatus.Open,
            (await club.LookUp(intoOffice.Token.Value)).Succeeded().Status
        );
    }

    [Fact]
    public async Task Being_removed_withdraws_the_removed_Members_open_Cabinet_Invitations()
    {
        await club.Join(florian, home, niko);
        var nikos = (await club.InviteInto(niko, home)).Succeeded();

        (await club.EndMembership(florian, home, niko)).Succeeded();

        Assert.Equal(
            InvitationStatus.Withdrawn,
            (await club.LookUp(nikos.Token.Value)).Succeeded().Status
        );
    }

    [Fact]
    public async Task A_new_person_registers_through_a_Cabinet_Invitation_and_is_a_Member_from_the_start()
    {
        (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded();
        var invitation = (await club.InviteInto(florian, home)).Succeeded();

        var anna = (await club.Register("anna", invitation.Token.Value)).Succeeded().Owner.Id;

        Assert.Equal([new CabinetSummary(home, "Zuhause")], await club.CabinetsOf(anna));
        Assert.Equal(
            ["Lagavulin 16"],
            (await club.BottlesIn(anna, home)).Succeeded().Select(bottle => bottle.Name),
            StringComparer.Ordinal
        );
        Assert.Equal(
            ["anna", "florian"],
            (await club.Members(florian, home)).Succeeded().Select(member => member.Username),
            StringComparer.Ordinal
        );
        var accepted = Assert.Single(await club.InvitationsOf(florian), sent =>
            sent.Id == invitation.Id
        );
        Assert.Equal(("anna", InvitationStatus.Accepted), (accepted.Accepter, accepted.Status));
    }

    [Fact]
    public async Task A_plain_Invitation_still_registers_an_Owner_without_Cabinets()
    {
        var anna = await club.RegisterInvited(florian, "anna");

        Assert.Empty(await club.CabinetsOf(anna));
    }

    [Fact]
    public async Task Registering_through_a_used_withdrawn_or_expired_Cabinet_Invitation_is_refused()
    {
        var used = (await club.InviteInto(florian, home)).Succeeded();
        (await club.Accept(niko, used.Token.Value)).Succeeded();
        var withdrawn = (await club.InviteInto(florian, home)).Succeeded();
        (await Withdraw(florian, withdrawn.Id)).Succeeded();
        var expired = (await club.InviteInto(florian, home)).Succeeded();
        host.Clock.Advance(Invitation.Lifetime);

        Assert.Equal(
            AuthErrors.InvitationUsed,
            (await club.Register("anna", used.Token.Value)).Failed()
        );
        Assert.Equal(
            AuthErrors.InvitationWithdrawn,
            (await club.Register("anna", withdrawn.Token.Value)).Failed()
        );
        Assert.Equal(
            AuthErrors.InvitationExpired,
            (await club.Register("anna", expired.Token.Value)).Failed()
        );
    }

    [Fact]
    public async Task A_failing_reaction_to_the_acceptance_leaves_no_Owner_and_no_membership()
    {
        var invitation = (await club.InviteInto(florian, home)).Succeeded();
        host.DomainEvents.FailWith(new InvalidOperationException("A reaction failed."));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            club.Register("anna", invitation.Token.Value)
        );

        host.DomainEvents.Reset();
        Assert.Equal(
            ["florian"],
            (await club.Members(florian, home)).Succeeded().Select(member => member.Username),
            StringComparer.Ordinal
        );
        Assert.Equal(
            InvitationStatus.Open,
            (await club.LookUp(invitation.Token.Value)).Succeeded().Status
        );
        Assert.Equal(
            AuthErrors.CredentialsWrong,
            (
                await host.Use<Auth, Domain.Result<OwnerId>>(auth =>
                    auth.SignIn(new Credentials("anna", Club.Password), Cancellation)
                )
            ).Failed()
        );
    }

    [Fact]
    public async Task An_acceptance_whose_Cabinet_is_gone_or_whose_sender_is_no_Member_adds_nobody()
    {
        var anna = await club.RegisterInvited(florian, "anna");
        var gone = new InvitationAccepted(
            new InvitationId(Guid.NewGuid()),
            florian,
            anna,
            new CabinetId(Guid.NewGuid())
        );
        var senderGone = new InvitationAccepted(
            new InvitationId(Guid.NewGuid()),
            Sender: null,
            anna,
            home
        );
        var senderNoMember = new InvitationAccepted(
            new InvitationId(Guid.NewGuid()),
            niko,
            anna,
            home
        );

        foreach (var acceptance in new[] { gone, senderGone, senderNoMember })
        {
            await Assert.ThrowsAsync<InvalidOperationException>(() => React(acceptance));
        }

        Assert.Empty(await club.CabinetsOf(anna));
    }

    private async Task React(InvitationAccepted acceptance)
    {
        await using var scope = host.Services.CreateAsyncScope();
        foreach (
            var handler in scope.ServiceProvider.GetServices<
                IInTransactionHandler<InvitationAccepted>
            >()
        )
        {
            await handler.Handle(acceptance, Cancellation);
        }
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Domain.Result<InvitationId>> Withdraw(OwnerId sender, InvitationId invitation) =>
        host.Use<Auth, Domain.Result<InvitationId>>(auth =>
            auth.WithdrawInvitation(sender, invitation, Cancellation)
        );
}
