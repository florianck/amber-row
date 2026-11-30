namespace AmberRow.Application.Menus;

using AmberRow.Domain.Cabinets;

public interface IMenuLinks
{
    MenuLink To(CabinetId cabinet);
}
