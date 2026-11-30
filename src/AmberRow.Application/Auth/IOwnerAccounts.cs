namespace AmberRow.Application.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;

public interface IOwnerAccounts
{
    Task<Result<OwnerId>> Register(
        NewOwner owner,
        Func<bool, Result> admission,
        CancellationToken cancellationToken
    );

    Task<Result<OwnerId>> RegisterInvited(
        NewOwner owner,
        InvitationTokenHash invitation,
        Func<Invitation?, OwnerId, Result> admission,
        CancellationToken cancellationToken
    );

    Task<bool> ReplacePassword(
        string username,
        Func<RecoveryCodeHash, bool> admits,
        PasswordReplacement replacement,
        CancellationToken cancellationToken
    );

    Task<Result> Delete(
        OwnerId owner,
        Func<Owner, Result> deletion,
        CancellationToken cancellationToken
    );

    Task<OwnerId?> FindByCredentials(Credentials credentials, CancellationToken cancellationToken);

    Task<OwnerProfile?> Find(OwnerId owner, CancellationToken cancellationToken);
}
