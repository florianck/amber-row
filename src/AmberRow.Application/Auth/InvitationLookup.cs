namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record InvitationLookup(string? Sender, string? CabinetName, InvitationStatus Status);
