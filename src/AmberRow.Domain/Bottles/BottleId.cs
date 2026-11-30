namespace AmberRow.Domain.Bottles;

public readonly record struct BottleId(Guid Value)
{
    // Guests reach a Bottle on the Menu by its id, so it must not be guessable like a time-ordered v7 GUID (ADR-0005).
    public static BottleId NewRandom() => new(Guid.NewGuid());
}
