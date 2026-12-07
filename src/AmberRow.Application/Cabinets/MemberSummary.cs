namespace AmberRow.Application.Cabinets;

using AmberRow.Domain.Auth;

public sealed record MemberSummary(OwnerId Owner, string Username, bool IsYou);
