namespace AmberRow.Application.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public interface IInvitations
{
    Task<Result<T>> ChangeSentBy<T>(
        OwnerId sender,
        Func<SentInvitations, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task<Result<T>> ChangePresented<T>(
        InvitationTokenHash token,
        Func<Invitation?, Task<Result<T>>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task<PresentedInvitation?> Presented(
        InvitationTokenHash token,
        CancellationToken cancellationToken
    );

    Task<IReadOnlyList<SentInvitation>> SentBy(OwnerId sender, CancellationToken cancellationToken);

    Task<IReadOnlyList<ReceivedInvitation>> AcceptedBy(
        OwnerId accepter,
        CancellationToken cancellationToken
    );

    Task<IReadOnlyList<Invitation>> Into(
        CabinetId cabinet,
        OwnerId? sentBy,
        CancellationToken cancellationToken
    );

    Task<bool> HasMember(CabinetId cabinet, OwnerId owner, CancellationToken cancellationToken);
}
