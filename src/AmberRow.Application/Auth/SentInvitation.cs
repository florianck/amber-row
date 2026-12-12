namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record SentInvitation(
    Invitation Invitation,
    string? AccepterUsername,
    string? CabinetName
);
