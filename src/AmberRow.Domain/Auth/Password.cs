namespace AmberRow.Domain.Auth;

public sealed class Password
{
    public const int MinimumLength = 12;

    private Password(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<Password> Create(string value) =>
        value.Length >= MinimumLength ? new Password(value) : AuthErrors.PasswordTooShort;

    public override string ToString() => "[password]";
}
