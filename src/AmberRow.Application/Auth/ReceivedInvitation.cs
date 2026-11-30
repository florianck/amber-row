namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record ReceivedInvitation(InvitationId Id, string? Sender);
