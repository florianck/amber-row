namespace AmberRow.Domain.Auth;

public static class AuthErrors
{
    public static readonly Error BootstrapCodeWrong = new(
        "auth.bootstrap-code-wrong",
        ErrorKind.Forbidden
    );

    public static readonly Error BootstrapClosed = new(
        "auth.bootstrap-closed",
        ErrorKind.Forbidden
    );

    public static readonly Error UsernameInvalid = new("auth.username-invalid", ErrorKind.Invalid);

    public static readonly Error PasswordTooShort = new(
        "auth.password-too-short",
        ErrorKind.Invalid
    );

    public static readonly Error CredentialsWrong = new(
        "auth.credentials-wrong",
        ErrorKind.Unauthorized
    );

    public static readonly Error RecoveryCodeWrong = new(
        "auth.recovery-code-wrong",
        ErrorKind.Unauthorized
    );

    public static readonly Error OwnerUnknown = new("auth.owner-unknown", ErrorKind.Unauthorized);
}
