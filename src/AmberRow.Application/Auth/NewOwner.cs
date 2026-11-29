namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record NewOwner(
    Username Username,
    Password Password,
    RecoveryCodeHash RecoveryCodeHash
);
