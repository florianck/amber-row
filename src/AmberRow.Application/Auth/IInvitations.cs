namespace AmberRow.Application.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;

public interface IInvitations
{
    Task<Result<T>> ChangeSentBy<T>(
        OwnerId sender,
        Func<SentInvitations, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task<IReadOnlyList<SentInvitation>> SentBy(OwnerId sender, CancellationToken cancellationToken);

    Task<IReadOnlyList<ReceivedInvitation>> AcceptedBy(
        OwnerId accepter,
        CancellationToken cancellationToken
    );
}
