namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;

public sealed class AuthErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { AuthErrors.BootstrapCodeWrong, "auth.bootstrap-code-wrong", ErrorKind.Forbidden },
            { AuthErrors.BootstrapClosed, "auth.bootstrap-closed", ErrorKind.Forbidden },
            { AuthErrors.UsernameInvalid, "auth.username-invalid", ErrorKind.Invalid },
            { AuthErrors.PasswordTooShort, "auth.password-too-short", ErrorKind.Invalid },
            { AuthErrors.CredentialsWrong, "auth.credentials-wrong", ErrorKind.Unauthorized },
            { AuthErrors.RecoveryCodeWrong, "auth.recovery-code-wrong", ErrorKind.Unauthorized },
            { AuthErrors.OwnerUnknown, "auth.owner-unknown", ErrorKind.Unauthorized },
            { AuthErrors.UsernameTaken, "auth.username-taken", ErrorKind.Conflict },
            { AuthErrors.InvitationUnknown, "auth.invitation-unknown", ErrorKind.Forbidden },
            { AuthErrors.InvitationExpired, "auth.invitation-expired", ErrorKind.Forbidden },
            { AuthErrors.InvitationWithdrawn, "auth.invitation-withdrawn", ErrorKind.Forbidden },
            { AuthErrors.InvitationUsed, "auth.invitation-used", ErrorKind.Forbidden },
            {
                AuthErrors.InvitationLimitReached,
                "auth.invitation-limit-reached",
                ErrorKind.Conflict
            },
            { AuthErrors.InvitationNotFound, "auth.invitation-not-found", ErrorKind.NotFound },
            { AuthErrors.InvitationNotOpen, "auth.invitation-not-open", ErrorKind.Conflict },
            {
                AuthErrors.InvitationWithoutCabinet,
                "auth.invitation-without-cabinet",
                ErrorKind.Invalid
            },
            { AuthErrors.CabinetNotFound, "auth.cabinet-not-found", ErrorKind.NotFound },
            { AuthErrors.DeletionNotConfirmed, "auth.deletion-not-confirmed", ErrorKind.Invalid },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
