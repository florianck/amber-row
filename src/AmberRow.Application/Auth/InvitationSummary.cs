namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public sealed record InvitationSummary(
    InvitationId Id,
    InvitationStatus Status,
    DateTimeOffset ExpiresAt,
    string? Accepter,
    CabinetId? Cabinet = null,
    string? CabinetName = null
);
