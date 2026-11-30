namespace AmberRow.Domain.Tests.Auth;

using System.Buffers.Text;
using AmberRow.Domain.Auth;

public sealed class InvitationTokenTests
{
    [Fact]
    public void A_token_carries_128_random_bits_in_URL_safe_characters()
    {
        var token = InvitationToken.Generate();

        Assert.Matches("^[A-Za-z0-9_-]{22}$", token.Value);
        Assert.Equal(16, Base64Url.DecodeFromChars(token.Value).Length);
    }

    [Fact]
    public void Every_token_is_new() =>
        Assert.Equal(
            100,
            Enumerable
                .Range(0, 100)
                .Select(_ => InvitationToken.Generate().Value)
                .Distinct(StringComparer.Ordinal)
                .Count()
        );

    [Fact]
    public void Its_hash_is_the_SHA_256_digest_of_the_presented_token()
    {
        var token = InvitationToken.Generate();

        Assert.Matches("^[0-9a-f]{64}$", token.Hash().Value);
        Assert.Equal(token.Hash(), InvitationTokenHash.Of(token.Value));
        Assert.NotEqual(token.Hash(), InvitationToken.Generate().Hash());
        Assert.Equal(
            "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
            InvitationTokenHash.Of("hello").Value
        );
    }

    [Fact]
    public void A_token_never_shows_itself_as_text()
    {
        var token = InvitationToken.Generate();

        Assert.NotEmpty(token.ToString());
        Assert.DoesNotContain(token.Value, token.ToString(), StringComparison.Ordinal);
    }
}
