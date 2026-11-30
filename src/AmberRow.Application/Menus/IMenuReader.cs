namespace AmberRow.Application.Menus;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public interface IMenuReader
{
    Task<Menu?> Of(CabinetId cabinet, CancellationToken cancellationToken);

    Task<bool> IsOwnedBy(CabinetId cabinet, OwnerId owner, CancellationToken cancellationToken);

    Task<CabinetId?> CabinetOf(BottleId bottle, CancellationToken cancellationToken);
}
