namespace AmberRow.Domain.Tastings;

public readonly record struct TastingId(Guid Value)
{
    public static TastingId NewRandom() => new(Guid.NewGuid());
}
