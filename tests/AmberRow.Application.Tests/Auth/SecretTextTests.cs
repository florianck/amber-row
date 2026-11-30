namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain.Auth;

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

    [Fact]
    public void An_invited_registration_shows_its_username_but_neither_its_password_nor_its_token()
    {
        var text = new InvitedOwnerRegistration(
            "niko",
            "correct horse battery",
            "c2VjcmV0LXRva2VuLXg"
        ).ToString();

        Assert.Contains("niko", text, StringComparison.Ordinal);
        Assert.DoesNotContain("horse", text, StringComparison.Ordinal);
        Assert.DoesNotContain("c2VjcmV0", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_new_Invitation_does_not_show_its_token()
    {
        var token = InvitationToken.Generate();

        var text = new NewInvitation(
            new InvitationId(Guid.NewGuid()),
            token,
            DateTimeOffset.UnixEpoch
        ).ToString();

        Assert.DoesNotContain(token.Value, text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_password_reset_shows_its_username_but_neither_its_recovery_code_nor_its_new_password()
    {
        var text = new PasswordReset(
            "florian",
            "7KQ2M-X9D4P-HT3VW-R8N6B",
            "correct horse battery"
        ).ToString();

        Assert.Contains("florian", text, StringComparison.Ordinal);
        Assert.DoesNotContain("7KQ2M", text, StringComparison.Ordinal);
        Assert.DoesNotContain("horse", text, StringComparison.Ordinal);
    }
}
