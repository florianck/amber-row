namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;

internal sealed record CreatedInvitation(Guid Id, string Token, DateTimeOffset ExpiresAt)
{
    public static CreatedInvitation From(NewInvitation invitation) =>
        new(invitation.Id.Value, invitation.Token.Value, invitation.ExpiresAt);

    public override string ToString() => $"{nameof(CreatedInvitation)} {{ Id = {Id} }}";
}
