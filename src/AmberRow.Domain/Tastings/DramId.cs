namespace AmberRow.Domain.Tastings;

public readonly record struct DramId(Guid Value)
{
    public static DramId NewRandom() => new(Guid.NewGuid());
}
