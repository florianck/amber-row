namespace AmberRow.Domain.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public interface IBottleRepository
{
    Task<OwnerId?> OwnerOfCabinet(CabinetId cabinet, CancellationToken cancellationToken);

    void Add(Bottle bottle);

    Task RemoveEveryBottleOf(OwnerId owner, CancellationToken cancellationToken);

    Task RemoveEveryBottleIn(CabinetId cabinet, CancellationToken cancellationToken);
}
