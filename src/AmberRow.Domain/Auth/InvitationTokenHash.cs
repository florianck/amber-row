namespace AmberRow.Domain.Auth;

using System.Security.Cryptography;
using System.Text;

public sealed record InvitationTokenHash(string Value)
{
    public static InvitationTokenHash Of(string presented) =>
        new(Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(presented))));
}
