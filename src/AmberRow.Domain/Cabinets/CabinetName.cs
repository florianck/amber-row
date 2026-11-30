namespace AmberRow.Domain.Cabinets;

public sealed record CabinetName
{
    public const int MaximumLength = 40;

    private CabinetName(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<CabinetName> Create(string typed)
    {
        var name = typed.Trim();
        return name.Length switch
        {
            0 => CabinetsErrors.NameRequired,
            > MaximumLength => CabinetsErrors.NameTooLong,
            _ => new CabinetName(name),
        };
    }

    internal static CabinetName Unloaded { get; } = new("");
}
