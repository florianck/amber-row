namespace AmberRow.Domain.Auth;

using AmberRow.Domain.Cabinets;

public sealed class SentInvitations
{
    public const int OpenLimit = 3;

    private readonly List<Invitation> invitations;

    public SentInvitations(OwnerId sender, IEnumerable<Invitation> invitations)
    {
        this.invitations = [.. invitations];
        if (this.invitations.Any(invitation => invitation.Sender != sender))
        {
            throw new ArgumentException(
                $"Every Invitation must be sent by {sender}.",
                nameof(invitations)
            );
        }

        Sender = sender;
    }

    public OwnerId Sender { get; }

    public IReadOnlyList<Invitation> Invitations => invitations;

    public Result<IssuedInvitation> Send(DateTimeOffset now, CabinetId? cabinet = null)
    {
        if (
            invitations.Count(invitation => invitation.StatusAt(now) == InvitationStatus.Open)
            >= OpenLimit
        )
        {
            return AuthErrors.InvitationLimitReached;
        }

        var token = InvitationToken.Generate();
        var invitation = new Invitation(Sender, token.Hash(), now, cabinet);
        invitations.Add(invitation);
        return new IssuedInvitation(invitation, token);
    }

    public Result<InvitationId> Withdraw(InvitationId id, DateTimeOffset now)
    {
        var invitation = invitations.Find(sent => sent.Id == id);
        if (invitation is null)
        {
            return AuthErrors.InvitationNotFound;
        }

        var withdrawn = invitation.Withdraw(now);
        return withdrawn.IsFailure(out var notOpen) ? notOpen : id;
    }
}
