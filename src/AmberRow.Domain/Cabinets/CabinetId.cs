namespace AmberRow.Domain.Cabinets;

public readonly record struct CabinetId(Guid Value)
{
    // Guests reach a Menu by the Cabinet id alone, so it must not be guessable like a time-ordered v7 GUID (ADR-0005).
    public static CabinetId NewRandom() => new(Guid.NewGuid());
}
