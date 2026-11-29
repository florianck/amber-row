namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;

public sealed class CredentialTests
{
    [Theory]
    [InlineData("flo")]
    [InlineData("florian")]
    [InlineData("Jürgen_1.a-b")]
    [InlineData("abcdefghijklmnopqrstuvwxyz012345")]
    public void A_username_of_3_to_32_letters_digits_dots_dashes_and_underscores_is_valid(
        string value
    )
    {
        Assert.False(Username.Create(value).IsFailure(out _, out var username));
        Assert.Equal(value, username.Value);
    }

    [Theory]
    [InlineData("")]
    [InlineData("fl")]
    [InlineData("abcdefghijklmnopqrstuvwxyz0123456")]
    [InlineData("flo rian")]
    [InlineData(" florian")]
    [InlineData("florian@home")]
    public void Any_other_username_is_invalid(string value)
    {
        Assert.True(Username.Create(value).IsFailure(out var error, out _));
        Assert.Equal(AuthErrors.UsernameInvalid, error);
    }

    [Fact]
    public void A_password_needs_at_least_12_characters()
    {
        Assert.True(Password.Create("elevenchars").IsFailure(out var error, out _));
        Assert.Equal(AuthErrors.PasswordTooShort, error);
        Assert.False(Password.Create("twelve chars").IsFailure(out _, out var password));
        Assert.Equal("twelve chars", password.Value);
    }

    [Fact]
    public void A_password_never_shows_itself_as_text()
    {
        Assert.False(Password.Create("correct horse battery").IsFailure(out _, out var password));

        Assert.NotEmpty(password.ToString());
        Assert.DoesNotContain("horse", password.ToString(), StringComparison.Ordinal);
    }
}
