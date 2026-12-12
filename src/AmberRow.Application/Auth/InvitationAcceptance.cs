namespace AmberRow.Application.Auth;

public sealed record InvitationAcceptance(string InvitationToken)
{
    public override string ToString() => nameof(InvitationAcceptance);
}
