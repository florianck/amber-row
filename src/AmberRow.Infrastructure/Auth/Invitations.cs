namespace AmberRow.Infrastructure.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class Invitations(AmberRowDbContext db) : IInvitations
{
    public async Task<Result<T>> ChangeSentBy<T>(
        OwnerId sender,
        Func<SentInvitations, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Locking the sender's row serialises their changes, so concurrent sends cannot all see fewer than the limit open.
        await db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM owners WHERE id = {sender.Value} FOR UPDATE",
            cancellationToken
        );
        var sent = new SentInvitations(
            sender,
            await db
                .Invitations.FromSql(
                    $"SELECT * FROM invitations WHERE sender_id = {sender.Value} FOR UPDATE"
                )
                .ToListAsync(cancellationToken)
        );
        var changed = change(sent);
        if (!changed.IsSuccess)
        {
            return changed;
        }

        db.Invitations.AddRange(
            sent.Invitations.Where(invitation => db.Entry(invitation).State == EntityState.Detached)
        );
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return changed;
    }

    public async Task<IReadOnlyList<SentInvitation>> SentBy(
        OwnerId sender,
        CancellationToken cancellationToken
    )
    {
        var sent = await db
            .Invitations.AsNoTracking()
            .Where(invitation => invitation.Sender == sender)
            .OrderBy(invitation => invitation.SentAt)
            .ToListAsync(cancellationToken);
        var accepters = sent.Select(invitation => invitation.Accepter)
            .OfType<OwnerId>()
            .Select(accepter => accepter.Value)
            .ToList();
        var usernames = await db
            .Users.AsNoTracking()
            .Where(account => accepters.Contains(account.Id))
            .ToDictionaryAsync(
                account => new OwnerId(account.Id),
                account => account.UserName,
                cancellationToken
            );
        return
        [
            .. sent.Select(invitation => new SentInvitation(
                invitation,
                invitation.Accepter is { } accepter ? usernames.GetValueOrDefault(accepter) : null
            )),
        ];
    }

    public async Task<IReadOnlyList<ReceivedInvitation>> AcceptedBy(
        OwnerId accepter,
        CancellationToken cancellationToken
    )
    {
        var accepted = await db
            .Invitations.AsNoTracking()
            .Where(invitation => invitation.Accepter == accepter)
            .ToListAsync(cancellationToken);
        var senders = accepted
            .Select(invitation => invitation.Sender)
            .OfType<OwnerId>()
            .Select(sender => sender.Value)
            .ToList();
        var usernames = await db
            .Users.AsNoTracking()
            .Where(account => senders.Contains(account.Id))
            .ToDictionaryAsync(
                account => new OwnerId(account.Id),
                account => account.UserName,
                cancellationToken
            );
        return
        [
            .. accepted.Select(invitation => new ReceivedInvitation(
                invitation.Id,
                invitation.Sender is { } sender ? usernames.GetValueOrDefault(sender) : null
            )),
        ];
    }
}
