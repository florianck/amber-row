namespace AmberRow.Application.Menus;

public sealed record Menu(string CabinetName, IReadOnlyList<MenuSection> Sections);
