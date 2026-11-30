namespace AmberRow.Application.Menus;

using AmberRow.Domain;

public sealed record MenuSection(SpiritCategory SpiritCategory, IReadOnlyList<MenuBottle> Bottles);
