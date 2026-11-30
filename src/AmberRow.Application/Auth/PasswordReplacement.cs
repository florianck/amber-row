namespace AmberRow.Application.Auth;

using AmberRow.Domain.Auth;

public sealed record PasswordReplacement(Password Password, RecoveryCodeHash RecoveryCodeHash);
