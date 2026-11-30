namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;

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
}
