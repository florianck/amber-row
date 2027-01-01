namespace AmberRow.Domain.Bottles;

public sealed record CountryCode
{
    private CountryCode(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<CountryCode> Create(string typed) =>
        CountryCodes.Assigned(typed) is { } code
            ? new CountryCode(code)
            : BottlesErrors.CountryUnknown;
}
