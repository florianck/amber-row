namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;

public sealed class SecretTextTests
{
    [Fact]
    public void A_registration_shows_its_username_but_neither_its_password_nor_its_bootstrap_code()
    {
        var text = new FirstOwnerRegistration(
            "florian",
            "correct horse battery",
            "bootstrap-secret"
        ).ToString();

        Assert.Contains("florian", text, StringComparison.Ordinal);
        Assert.DoesNotContain("horse", text, StringComparison.Ordinal);
        Assert.DoesNotContain("bootstrap-secret", text, StringComparison.Ordinal);
    }

    [Fact]
    public void Credentials_show_their_username_but_not_their_password()
    {
        var text = new Credentials("florian", "correct horse battery").ToString();

        Assert.Contains("florian", text, StringComparison.Ordinal);
        Assert.DoesNotContain("horse", text, StringComparison.Ordinal);
    }
}
