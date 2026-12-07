namespace AmberRow.Infrastructure.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

internal sealed class OwnerAccounts(AmberRowDbContext db, UserManager<OwnerAccount> accounts)
    : IOwnerAccounts
{
    public async Task<Result<OwnerId>> Register(
        NewOwner owner,
        Func<bool, Result> admission,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await OwnerAccountsModel.LockAgainstConcurrentRegistrations(db, cancellationToken);
        if (admission(await db.Users.AnyAsync(cancellationToken)).IsFailure(out var refused))
        {
            return refused;
        }

        var id = new OwnerId(Guid.NewGuid());
        if ((await Create(owner, id)).IsFailure(out var taken))
        {
            return taken;
        }

        await transaction.CommitAsync(cancellationToken);
        return id;
    }

    public async Task<Result<OwnerId>> RegisterInvited(
        NewOwner owner,
        InvitationTokenHash invitation,
        Func<Invitation?, OwnerId, Result> admission,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var presented = (
            await db
                .Invitations.FromSql(
                    $"SELECT * FROM invitations WHERE token_hash = {invitation.Value} FOR UPDATE"
                )
                .AsNoTracking()
                .ToListAsync(cancellationToken)
        ).SingleOrDefault();
        var id = new OwnerId(Guid.NewGuid());
        if (admission(presented, id).IsFailure(out var refused))
        {
            return refused;
        }

        if ((await Create(owner, id)).IsFailure(out var taken))
        {
            return taken;
        }

        db.Invitations.Update(
            presented ?? throw new InvalidOperationException("An admitted Invitation exists.")
        );
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return id;
    }

    public async Task<bool> ReplacePassword(
        string username,
        Func<RecoveryCodeHash, bool> admits,
        PasswordReplacement replacement,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var account = await OwnerAccountsModel.LockOwnerNamed(
            db,
            accounts.NormalizeName(username),
            cancellationToken
        );
        if (account is null || !admits(new RecoveryCodeHash(account.RecoveryCodeHash)))
        {
            return false;
        }

        account.RecoveryCodeHash = replacement.RecoveryCodeHash.Value;
        account.PasswordHash = accounts.PasswordHasher.HashPassword(
            account,
            replacement.Password.Value
        );
        var updated = await accounts.UpdateSecurityStampAsync(account);
        if (!updated.Succeeded)
        {
            throw new InvalidOperationException(
                $"Identity refused a password the domain accepted: {string.Join(", ", updated.Errors.Select(error => error.Code))}"
            );
        }

        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<Result> Delete(
        OwnerId owner,
        Func<Owner, Result> deletion,
        CancellationToken cancellationToken
    )
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var account = await OwnerAccountsModel.LockOwner(db, owner.Value, cancellationToken);
        if (account is null)
        {
            return AuthErrors.OwnerUnknown;
        }

        var deleted = new Owner(owner, account.UserName ?? "");
        if (deletion(deleted).IsFailure(out var refused))
        {
            return refused;
        }

        await InvitationsModel.RemoveThoseLeftWithoutAnOwner(db, owner, cancellationToken);
        db.EnlistUntracked(deleted);
        await db.SaveChangesAsync(cancellationToken);
        // Deleted only after the reactions to OwnerDeleted are saved, so the Owner's memberships end before their row goes.
        await db
            .Users.Where(stored => stored.Id == owner.Value)
            .ExecuteDeleteAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Result.Success;
    }

    public async Task<OwnerId?> FindByCredentials(
        Credentials credentials,
        CancellationToken cancellationToken
    ) =>
        await accounts.FindByNameAsync(credentials.Username) is { } account
        && await accounts.CheckPasswordAsync(account, credentials.Password)
            ? new OwnerId(account.Id)
            : null;

    public async Task<OwnerProfile?> Find(OwnerId owner, CancellationToken cancellationToken) =>
        await db
            .Users.AsNoTracking()
            .Where(account => account.Id == owner.Value)
            .Select(account => new OwnerProfile(owner, account.UserName ?? ""))
            .SingleOrDefaultAsync(cancellationToken);

    private async Task<Result> Create(NewOwner owner, OwnerId id)
    {
        var account = new OwnerAccount
        {
            Id = id.Value,
            UserName = owner.Username.Value,
            RecoveryCodeHash = owner.RecoveryCodeHash.Value,
        };
        var created = await accounts.CreateAsync(account, owner.Password.Value);
        if (created.Succeeded)
        {
            return Result.Success;
        }

        var duplicate = accounts.ErrorDescriber.DuplicateUserName("").Code;
        return created.Errors.Any(error => error.Code == duplicate)
            ? AuthErrors.UsernameTaken
            : throw new InvalidOperationException(
                $"Identity refused an Owner the domain accepted: {string.Join(", ", created.Errors.Select(error => error.Code))}"
            );
    }
}
