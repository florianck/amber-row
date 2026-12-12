namespace AmberRow.Domain.Cabinets;

using AmberRow.Domain.Auth;

public interface ICabinetRepository
{
    void Add(Cabinet cabinet);

    void Remove(Cabinet cabinet);

    Task<Cabinet?> Find(CabinetId id, CancellationToken cancellationToken);

    Task<Result> ChangeMembership(
        CabinetId id,
        Func<Cabinet?, Result> change,
        CancellationToken cancellationToken
    );

    Task<Cabinet?> LockForMembershipChange(CabinetId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Cabinet>> LockEveryCabinetOf(
        OwnerId member,
        CancellationToken cancellationToken
    );
}
