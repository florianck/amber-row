namespace AmberRow.Application.Auth;

public sealed record PasswordReset(string Username, string RecoveryCode, string NewPassword)
{
    public override string ToString() => $"{nameof(PasswordReset)} {{ Username = {Username} }}";
}
