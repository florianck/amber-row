namespace AmberRow.Domain.Tests;

using AmberRow.Domain;

public sealed class PhotoKeyTests
{
    [Fact]
    public void A_new_key_is_32_lowercase_hex_digits_and_parses_back()
    {
        var key = PhotoKey.NewRandom();

        Assert.Equal(key, Parsed(key.Value));
        Assert.Equal(32, key.Value.Length);
    }

    [Theory]
    [InlineData("")]
    [InlineData("0123456789abcdef")]
    [InlineData("0123456789abcdef0123456789abcdef0")]
    [InlineData("0123456789ABCDEF0123456789ABCDEF")]
    [InlineData("0123456789abcdef0123456789abcdeg")]
    [InlineData("zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz")]
    public void Anything_but_32_lowercase_hex_digits_is_no_key(string typed) =>
        Assert.Equal(
            PhotoErrors.KeyInvalid,
            PhotoKey
                .Parse(typed)
                .Match(key => throw new InvalidOperationException(key.Value), error => error)
        );

    private static PhotoKey Parsed(string typed) =>
        PhotoKey
            .Parse(typed)
            .Match(key => key, error => throw new InvalidOperationException(error.Code));
}
