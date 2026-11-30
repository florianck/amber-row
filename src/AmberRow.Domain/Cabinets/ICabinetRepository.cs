namespace AmberRow.Domain.Cabinets;

using AmberRow.Domain.Auth;

public interface ICabinetRepository
{
    void Add(Cabinet cabinet);

    void Remove(Cabinet cabinet);

    Task<Cabinet?> Find(CabinetId id, CancellationToken cancellationToken);

    Task RemoveEveryCabinetOf(OwnerId owner, CancellationToken cancellationToken);
}
