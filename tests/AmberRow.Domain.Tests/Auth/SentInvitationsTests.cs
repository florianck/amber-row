namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Tests.Testing;

public sealed class SentInvitationsTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 29, 20, 0, 0, TimeSpan.Zero);

    [Fact]
    public void An_Owner_cannot_be_given_someone_elses_Invitations()
    {
        var florian = new SentInvitations(new OwnerId(Guid.NewGuid()), []);
        var sent = florian
            .Send(Now)
            .Match(
                issued => issued.Invitation,
                error => throw new InvalidOperationException(error.Code)
            );

        Assert.Throws<ArgumentException>(() =>
            new SentInvitations(new OwnerId(Guid.NewGuid()), [sent])
        );
    }

    [Fact]
    public void A_sent_Invitation_belongs_to_its_sender_and_expires_after_seven_days()
    {
        var sender = new OwnerId(Guid.NewGuid());
        var sent = new SentInvitations(sender, []);

        var issued = sent.Send(Now)
            .Match(issued => issued, error => throw new InvalidOperationException(error.Code));

        Assert.Equal(sender, issued.Invitation.Sender);
        Assert.Equal(issued.Token.Hash(), issued.Invitation.TokenHash);
        Assert.Equal(Now, issued.Invitation.SentAt);
        Assert.Equal(Now.AddDays(7), issued.Invitation.ExpiresAt);
        Assert.Equal(
            InvitationStatus.Open,
            issued.Invitation.StatusAt(Now.AddDays(7).AddTicks(-1))
        );
        Assert.Equal(InvitationStatus.Expired, issued.Invitation.StatusAt(Now.AddDays(7)));
        Assert.Equal(issued.Invitation, Assert.Single(sent.Invitations));
    }

    [Fact]
    public void An_Owner_has_at_most_three_open_Invitations()
    {
        var sent = SentBySomeone();
        var accepted = sent.Send(Now).Succeeded().Invitation;
        var withdrawn = sent.Send(Now).Succeeded().Invitation;
        sent.Send(Now).Succeeded();
        Assert.Equal(AuthErrors.InvitationLimitReached, sent.Send(Now).Failed());
        Assert.Equal(3, sent.Invitations.Count);

        accepted.Accept(new OwnerId(Guid.NewGuid()), Now).Succeeded();
        sent.Withdraw(withdrawn.Id, Now).Succeeded();
        sent.Send(Now).Succeeded();
        sent.Send(Now).Succeeded();
        Assert.Equal(AuthErrors.InvitationLimitReached, sent.Send(Now).Failed());

        Assert.True(sent.Send(Now + Invitation.Lifetime).IsSuccess);
    }

    [Fact]
    public void Withdrawing_closes_only_the_named_Invitation()
    {
        var sent = SentBySomeone();
        var kept = sent.Send(Now).Succeeded().Invitation;
        var withdrawn = sent.Send(Now).Succeeded().Invitation;

        Assert.Equal(withdrawn.Id, sent.Withdraw(withdrawn.Id, Now).Succeeded());

        Assert.Equal(InvitationStatus.Withdrawn, withdrawn.StatusAt(Now));
        Assert.Equal(InvitationStatus.Open, kept.StatusAt(Now));
    }

    [Fact]
    public void An_Invitation_the_Owner_did_not_send_cannot_be_withdrawn()
    {
        var elsewhere = SentBySomeone().Send(Now).Succeeded().Invitation;
        var sent = SentBySomeone();
        sent.Send(Now).Succeeded();

        Assert.Equal(AuthErrors.InvitationNotFound, sent.Withdraw(elsewhere.Id, Now).Failed());
        Assert.Equal(InvitationStatus.Open, elsewhere.StatusAt(Now));
    }

    [Fact]
    public void Only_an_open_Invitation_can_be_withdrawn()
    {
        var sent = SentBySomeone();
        var accepted = sent.Send(Now).Succeeded().Invitation;
        accepted.Accept(new OwnerId(Guid.NewGuid()), Now).Succeeded();
        var expired = sent.Send(Now).Succeeded().Invitation;
        var expiry = Now + Invitation.Lifetime;

        Assert.Equal(AuthErrors.InvitationNotOpen, sent.Withdraw(accepted.Id, Now).Failed());
        Assert.Equal(AuthErrors.InvitationNotOpen, sent.Withdraw(expired.Id, expiry).Failed());
        Assert.Null(accepted.WithdrawnAt);
        Assert.Null(expired.WithdrawnAt);
    }

    [Fact]
    public void Open_and_accepted_Invitations_are_listed_and_withdrawn_and_expired_ones_are_not()
    {
        var sent = SentBySomeone();
        var accepted = sent.Send(Now).Succeeded().Invitation;
        accepted.Accept(new OwnerId(Guid.NewGuid()), Now).Succeeded();
        var withdrawn = sent.Send(Now).Succeeded().Invitation;
        sent.Withdraw(withdrawn.Id, Now).Succeeded();
        var open = sent.Send(Now).Succeeded().Invitation;

        Assert.True(open.IsListedAt(Now));
        Assert.True(accepted.IsListedAt(Now));
        Assert.False(withdrawn.IsListedAt(Now));
        Assert.False(open.IsListedAt(Now + Invitation.Lifetime));
        Assert.True(accepted.IsListedAt(Now + Invitation.Lifetime));
    }

    private static SentInvitations SentBySomeone() => new(new OwnerId(Guid.NewGuid()), []);
}
