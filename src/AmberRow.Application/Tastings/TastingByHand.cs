namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Bottles;

public sealed record TastingByHand(string Title, int Tasters, IReadOnlyList<BottleId> Bottles);
