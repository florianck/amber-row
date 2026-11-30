namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record InvitationSummary(
    InvitationId Id,
    InvitationStatus Status,
    DateTimeOffset ExpiresAt,
    string? Accepter
);
