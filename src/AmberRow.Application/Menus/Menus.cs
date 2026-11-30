namespace AmberRow.Application.Menus;

using AmberRow.Domain;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Menus;

public sealed class Menus(IMenuReader reader, IMenuLinks links, ICurrentOwner currentOwner)
{
    public async Task<Result<Menu>> Of(CabinetId cabinet, CancellationToken cancellationToken) =>
        await reader.Of(cabinet, cancellationToken) is { } menu ? menu : MenusErrors.NotFound;

    public async Task<Result<MenuLink>> LinkTo(
        CabinetId cabinet,
        CancellationToken cancellationToken
    )
    {
        var owner = currentOwner.Id
            ?? throw new InvalidOperationException("Only a signed-in Owner shares a Menu.");
        return await reader.IsOwnedBy(cabinet, owner, cancellationToken)
            ? links.To(cabinet)
            : MenusErrors.NotFound;
    }
}
