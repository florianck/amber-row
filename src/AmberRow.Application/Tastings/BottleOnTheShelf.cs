namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;

public sealed record BottleOnTheShelf(BottleId Id, bool IsFinished, PhotoKey? MainPhoto);
