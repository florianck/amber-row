namespace AmberRow.Domain.Auth;

using AmberRow.Domain.Cabinets;

public interface IInvitationRepository
{
    Task<IReadOnlyList<Invitation>> Into(
        CabinetId cabinet,
        OwnerId? sentBy,
        CancellationToken cancellationToken
    );
}
