namespace AmberRow.Domain.Auth;

using System.Text.RegularExpressions;

public sealed partial record Username
{
    private Username(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<Username> Create(string value) =>
        Allowed().IsMatch(value) ? new Username(value) : AuthErrors.UsernameInvalid;

    [GeneratedRegex(@"^[\p{L}\p{N}._-]{3,32}$", RegexOptions.None, matchTimeoutMilliseconds: 100)]
    private static partial Regex Allowed();
}
