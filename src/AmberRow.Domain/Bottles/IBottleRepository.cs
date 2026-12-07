namespace AmberRow.Domain.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public interface IBottleRepository
{
    Task<bool> HasMember(CabinetId cabinet, OwnerId owner, CancellationToken cancellationToken);

    Task<Bottle?> Find(BottleId id, CancellationToken cancellationToken);

    void Add(Bottle bottle);

    void Remove(Bottle bottle);

    Task RemoveEveryBottleIn(CabinetId cabinet, CancellationToken cancellationToken);
}
