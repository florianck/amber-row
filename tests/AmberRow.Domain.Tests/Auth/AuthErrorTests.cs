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
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
