namespace AmberRow.Application.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;

public sealed class Auth(IOwnerAccounts accounts, BootstrapCode bootstrapCode)
{
    public async Task<Result<RegisteredOwner>> RegisterFirstOwner(
        FirstOwnerRegistration registration,
        CancellationToken cancellationToken
    )
    {
        if (Username.Create(registration.Username).IsFailure(out var invalid, out var username))
        {
            return invalid;
        }

        if (Password.Create(registration.Password).IsFailure(out var tooShort, out var password))
        {
            return tooShort;
        }

        var recoveryCode = RecoveryCode.Generate();
        var registered = await accounts.Register(
            new NewOwner(username, password, recoveryCode.Hash()),
            anOwnerExists => bootstrapCode.Admits(registration.BootstrapCode, anOwnerExists),
            cancellationToken
        );
        return registered.Match<Result<RegisteredOwner>>(
            id => new RegisteredOwner(new OwnerProfile(id, username.Value), recoveryCode),
            error => error
        );
    }

    public async Task<Result<RecoveryCode>> ResetPassword(
        PasswordReset reset,
        CancellationToken cancellationToken
    )
    {
        if (Password.Create(reset.NewPassword).IsFailure(out var tooShort, out var password))
        {
            return tooShort;
        }

        if (RecoveryCode.Parse(reset.RecoveryCode) is not { } presented)
        {
            return AuthErrors.RecoveryCodeWrong;
        }

        var newRecoveryCode = RecoveryCode.Generate();
        return await accounts.ReplacePassword(
            reset.Username,
            stored => stored.Admits(presented),
            new PasswordReplacement(password, newRecoveryCode.Hash()),
            cancellationToken
        )
            ? newRecoveryCode
            : AuthErrors.RecoveryCodeWrong;
    }

    public async Task<Result<OwnerId>> SignIn(
        Credentials credentials,
        CancellationToken cancellationToken
    ) =>
        await accounts.FindByCredentials(credentials, cancellationToken) is { } owner
            ? owner
            : AuthErrors.CredentialsWrong;

    public async Task<Result<OwnerProfile>> Me(
        OwnerId owner,
        CancellationToken cancellationToken
    ) =>
        await accounts.Find(owner, cancellationToken) is { } profile
            ? profile
            : AuthErrors.OwnerUnknown;
}
