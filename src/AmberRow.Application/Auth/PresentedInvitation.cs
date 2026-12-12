namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record PresentedInvitation(
    Invitation Invitation,
    string? SenderUsername,
    string? CabinetName
);
