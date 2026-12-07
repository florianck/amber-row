namespace AmberRow.Infrastructure.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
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

    public async Task<Result<T>> ChangePresented<T>(
        InvitationTokenHash token,
        Func<Invitation?, Task<Result<T>>> change,
        CancellationToken cancellationToken
    )
        where T : notnull
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Locking the presented Invitation lets only one of two concurrent acceptances use it.
        var presented = await db
            .Invitations.FromSql(
                $"SELECT * FROM invitations WHERE token_hash = {token.Value} FOR UPDATE"
            )
            .SingleOrDefaultAsync(cancellationToken);
        var changed = await change(presented);
        if (!changed.IsSuccess)
        {
            return changed;
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return changed;
    }

    public async Task<PresentedInvitation?> Presented(
        InvitationTokenHash token,
        CancellationToken cancellationToken
    )
    {
        if (
            await db
                .Invitations.AsNoTracking()
                .SingleOrDefaultAsync(
                    invitation => invitation.TokenHash == token,
                    cancellationToken
                )
            is not { } invitation
        )
        {
            return null;
        }

        var sender = invitation.Sender is { } senderId
            ? (await Usernames([senderId], cancellationToken)).GetValueOrDefault(senderId)
            : null;
        var cabinet = invitation.Cabinet is { } cabinetId
            ? (await CabinetNames([cabinetId], cancellationToken)).GetValueOrDefault(cabinetId)
            : null;
        return new PresentedInvitation(invitation, sender, cabinet);
    }

    public async Task<IReadOnlyList<Invitation>> Into(
        CabinetId cabinet,
        OwnerId? sentBy,
        CancellationToken cancellationToken
    ) =>
        await db
            .Invitations.Where(invitation =>
                invitation.Cabinet == cabinet
                && (sentBy == null || invitation.Sender == sentBy)
                && invitation.AcceptedAt == null
                && invitation.WithdrawnAt == null
            )
            .ToListAsync(cancellationToken);

    public Task<bool> HasMember(
        CabinetId cabinet,
        OwnerId owner,
        CancellationToken cancellationToken
    ) =>
        db
            .Database.SqlQuery<int>(
                $"SELECT 1 AS \"Value\" FROM cabinet_members WHERE cabinet_id = {cabinet.Value} AND owner_id = {owner.Value}"
            )
            .AnyAsync(cancellationToken);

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
        var usernames = await Usernames(
            [.. sent.Select(invitation => invitation.Accepter).OfType<OwnerId>()],
            cancellationToken
        );
        var cabinetNames = await CabinetNames(
            [.. sent.Select(invitation => invitation.Cabinet).OfType<CabinetId>()],
            cancellationToken
        );
        return
        [
            .. sent.Select(invitation => new SentInvitation(
                invitation,
                invitation.Accepter is { } accepter ? usernames.GetValueOrDefault(accepter) : null,
                invitation.Cabinet is { } cabinet ? cabinetNames.GetValueOrDefault(cabinet) : null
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
        var usernames = await Usernames(
            [.. accepted.Select(invitation => invitation.Sender).OfType<OwnerId>()],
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

    private async Task<Dictionary<OwnerId, string?>> Usernames(
        IReadOnlyList<OwnerId> owners,
        CancellationToken cancellationToken
    )
    {
        var ids = owners.Select(owner => owner.Value).ToList();
        return await db
            .Users.AsNoTracking()
            .Where(account => ids.Contains(account.Id))
            .ToDictionaryAsync(
                account => new OwnerId(account.Id),
                account => account.UserName,
                cancellationToken
            );
    }

    private async Task<Dictionary<CabinetId, string>> CabinetNames(
        IReadOnlyList<CabinetId> cabinets,
        CancellationToken cancellationToken
    )
    {
        var ids = cabinets.Select(cabinet => cabinet.Value).ToArray();
        return (
            await db
                .Database.SqlQuery<CabinetNameRow>(
                    $"SELECT id, name FROM cabinets WHERE id = ANY({ids})"
                )
                .ToListAsync(cancellationToken)
        ).ToDictionary(row => new CabinetId(row.Id), row => row.Name);
    }

    private sealed record CabinetNameRow(Guid Id, string Name);
}
