namespace AmberRow.Application.Tastings;

public sealed record TastingRequest(int BottleCount, int Tasters, string? Wish);
