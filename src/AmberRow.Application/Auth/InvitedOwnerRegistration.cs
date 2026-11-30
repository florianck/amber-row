namespace AmberRow.Application.Auth;

public sealed record InvitedOwnerRegistration(
    string Username,
    string Password,
    string InvitationToken
)
{
    public override string ToString() =>
        $"{nameof(InvitedOwnerRegistration)} {{ Username = {Username} }}";
}
