namespace AmberRow.Domain;

using System.Security.Cryptography;

public sealed record PhotoKey
{
    private const int RandomBytes = 16;

    private PhotoKey(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static PhotoKey NewRandom() =>
        new(Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(RandomBytes)));

    public static Result<PhotoKey> Parse(string typed) =>
        typed.Length == RandomBytes * 2 && typed.All(char.IsAsciiHexDigitLower)
            ? new PhotoKey(typed)
            : PhotoErrors.KeyInvalid;

    public override string ToString() => Value;
}
