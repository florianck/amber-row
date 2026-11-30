namespace AmberRow.Domain.Auth;

public sealed record IssuedInvitation(Invitation Invitation, InvitationToken Token);
