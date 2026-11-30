namespace AmberRow.Domain.Auth;

using System.Buffers.Text;
using System.Security.Cryptography;

public sealed class InvitationToken
{
    private const int RandomBytes = 16;

    private InvitationToken(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static InvitationToken Generate() =>
        new(Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(RandomBytes)));

    public InvitationTokenHash Hash() => InvitationTokenHash.Of(Value);

    public override string ToString() => "[invitation token]";
}
