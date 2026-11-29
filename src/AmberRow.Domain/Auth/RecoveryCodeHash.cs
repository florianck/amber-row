namespace AmberRow.Domain.Auth;

using System.Security.Cryptography;
using System.Text;

public sealed record RecoveryCodeHash(string Value)
{
    public bool Admits(RecoveryCode presented) =>
        CryptographicOperations.FixedTimeEquals(
            Encoding.ASCII.GetBytes(Value),
            Encoding.ASCII.GetBytes(presented.Hash().Value)
        );
}
