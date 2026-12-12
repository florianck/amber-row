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

    public static readonly Error UsernameTaken = new("auth.username-taken", ErrorKind.Conflict);

    public static readonly Error InvitationUnknown = new(
        "auth.invitation-unknown",
        ErrorKind.Forbidden
    );

    public static readonly Error InvitationExpired = new(
        "auth.invitation-expired",
        ErrorKind.Forbidden
    );

    public static readonly Error InvitationWithdrawn = new(
        "auth.invitation-withdrawn",
        ErrorKind.Forbidden
    );

    public static readonly Error InvitationUsed = new("auth.invitation-used", ErrorKind.Forbidden);

    public static readonly Error InvitationLimitReached = new(
        "auth.invitation-limit-reached",
        ErrorKind.Conflict
    );

    public static readonly Error InvitationNotFound = new(
        "auth.invitation-not-found",
        ErrorKind.NotFound
    );

    public static readonly Error InvitationNotOpen = new(
        "auth.invitation-not-open",
        ErrorKind.Conflict
    );

    public static readonly Error InvitationWithoutCabinet = new(
        "auth.invitation-without-cabinet",
        ErrorKind.Invalid
    );

    public static readonly Error CabinetNotFound = new(
        "auth.cabinet-not-found",
        ErrorKind.NotFound
    );

    public static readonly Error DeletionNotConfirmed = new(
        "auth.deletion-not-confirmed",
        ErrorKind.Invalid
    );
}
