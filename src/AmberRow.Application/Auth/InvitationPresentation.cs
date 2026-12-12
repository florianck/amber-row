namespace AmberRow.Application.Auth;

public sealed record InvitationPresentation(string InvitationToken)
{
    public override string ToString() => nameof(InvitationPresentation);
}
