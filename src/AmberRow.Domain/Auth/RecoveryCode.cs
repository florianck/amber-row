namespace AmberRow.Domain.Auth;

using System.Security.Cryptography;
using System.Text;

public sealed class RecoveryCode
{
    private const string Alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    private const int GroupLength = 5;
    private const int Groups = 4;

    private readonly string characters;

    private RecoveryCode(string characters)
    {
        this.characters = characters;
    }

    public string Value =>
        string.Join('-', characters.Chunk(GroupLength).Select(group => new string(group)));

    public static RecoveryCode Generate() =>
        new(RandomNumberGenerator.GetString(Alphabet, GroupLength * Groups));

    public static RecoveryCode? Parse(string presented)
    {
        var typed = string.Concat(
            presented
                .Where(character => character != '-' && !char.IsWhiteSpace(character))
                .Select(char.ToUpperInvariant)
        );
        return typed.Length == GroupLength * Groups && typed.All(Alphabet.Contains)
            ? new RecoveryCode(typed)
            : null;
    }

    public RecoveryCodeHash Hash() =>
        new(Convert.ToHexStringLower(SHA256.HashData(Encoding.ASCII.GetBytes(characters))));

    public override string ToString() => "[recovery code]";
}
