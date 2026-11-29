namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record RegisteredOwner(OwnerProfile Owner, RecoveryCode RecoveryCode);
