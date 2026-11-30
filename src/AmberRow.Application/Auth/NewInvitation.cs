namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record NewInvitation(
    InvitationId Id,
    InvitationToken Token,
    DateTimeOffset ExpiresAt
);
