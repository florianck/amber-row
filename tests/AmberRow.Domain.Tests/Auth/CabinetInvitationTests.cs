namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets;

public sealed class CabinetInvitationTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 20, 0, 0, TimeSpan.Zero);
    private static readonly OwnerId Florian = new(Guid.NewGuid());
    private static readonly OwnerId Niko = new(Guid.NewGuid());
    private static readonly CabinetId Home = new(Guid.NewGuid());
    private static readonly CabinetId Office = new(Guid.NewGuid());

    [Fact]
    public void Accepting_a_Cabinet_Invitation_answers_its_Cabinet_and_raises_InvitationAccepted()
    {
        var invitation = Send(Home);

        Assert.Equal(Home, Succeeded(invitation.AcceptIntoCabinet(Niko, Now)));

        Assert.Equal(InvitationStatus.Accepted, invitation.StatusAt(Now));
        Assert.Equal(Niko, invitation.Accepter);
        var raised = Assert.Single(invitation.DomainEvents.Raised);
        Assert.Equal(new InvitationAccepted(invitation.Id, Florian, Niko, Home), raised);
        Assert.Equal("auth.invitation-accepted", raised.Name);
    }

    [Fact]
    public void Registering_through_a_plain_Invitation_raises_InvitationAccepted_without_a_Cabinet()
    {
        var invitation = Send(cabinet: null);

        Assert.True(invitation.Accept(Niko, Now).IsSuccess);

        Assert.Equal(
            [new InvitationAccepted(invitation.Id, Florian, Niko, Cabinet: null)],
            invitation.DomainEvents.Raised
        );
    }

    [Fact]
    public void A_plain_Invitation_cannot_be_accepted_into_a_Cabinet()
    {
        var invitation = Send(cabinet: null);

        Assert.Equal(
            AuthErrors.InvitationWithoutCabinet,
            Failed(invitation.AcceptIntoCabinet(Niko, Now))
        );
        Assert.Equal(InvitationStatus.Open, invitation.StatusAt(Now));
        Assert.Empty(invitation.DomainEvents.Raised);
    }

    [Fact]
    public void An_expired_Cabinet_Invitation_is_refused_as_expired()
    {
        var invitation = Send(Home);

        Assert.Equal(
            AuthErrors.InvitationExpired,
            Failed(invitation.AcceptIntoCabinet(Niko, Now + Invitation.Lifetime))
        );
        Assert.Empty(invitation.DomainEvents.Raised);
    }

    [Fact]
    public void A_used_plain_Invitation_is_refused_as_used_before_it_is_refused_as_plain()
    {
        var invitation = Send(cabinet: null);
        Assert.True(invitation.Accept(Niko, Now).IsSuccess);

        Assert.Equal(AuthErrors.InvitationUsed, Failed(invitation.AcceptIntoCabinet(Niko, Now)));
    }

    [Fact]
    public void Withdrawing_the_Invitations_into_a_Cabinet_withdraws_only_open_ones_into_it()
    {
        var home = Send(Home);
        var office = Send(Office);
        var plain = Send(cabinet: null);
        var accepted = Send(Home);
        Succeeded(accepted.AcceptIntoCabinet(Niko, Now));

        foreach (var invitation in new[] { home, office, plain, accepted })
        {
            invitation.WithdrawIfInto(Home, Now);
        }

        Assert.Equal(InvitationStatus.Withdrawn, home.StatusAt(Now));
        Assert.Equal(Now, home.WithdrawnAt);
        Assert.Equal(InvitationStatus.Open, office.StatusAt(Now));
        Assert.Equal(InvitationStatus.Open, plain.StatusAt(Now));
        Assert.Equal(InvitationStatus.Accepted, accepted.StatusAt(Now));
        Assert.Null(accepted.WithdrawnAt);
    }

    [Fact]
    public void An_expired_Invitation_into_the_Cabinet_stays_expired()
    {
        var invitation = Send(Home);

        invitation.WithdrawIfInto(Home, Now + Invitation.Lifetime);

        Assert.Null(invitation.WithdrawnAt);
    }

    private static Invitation Send(CabinetId? cabinet) =>
        new SentInvitations(Florian, [])
            .Send(Now, cabinet)
            .Match(
                issued => issued.Invitation,
                error => throw new InvalidOperationException(error.Code)
            );

    private static T Succeeded<T>(Result<T> result)
        where T : notnull =>
        result.Match(value => value, error => throw new InvalidOperationException(error.Code));

    private static Error Failed<T>(Result<T> result)
        where T : notnull =>
        result.Match(value => throw new InvalidOperationException($"{value}"), error => error);
}
