namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Auth;

public sealed record CabinetMember(OwnerId Owner, string Username);
