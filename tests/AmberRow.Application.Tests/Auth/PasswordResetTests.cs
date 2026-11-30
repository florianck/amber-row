namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;

public sealed class PasswordResetTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string OldPassword = "correct horse battery";
    private const string NewPassword = "staple of the amber row";
    private RegisteredOwner Florian
    {
        get => field ?? throw new InvalidOperationException("Florian registers before each test.");
        set;
    }

    private string TheRecoveryCode => Florian.RecoveryCode.Value;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        Florian = (
            await Use(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration(
                        "Florian",
                        OldPassword,
                        AmberRowTestHost.BootstrapCode
                    ),
                    Cancellation
                )
            )
        ).Match(registered => registered, error => throw new InvalidOperationException(error.Code));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task With_the_recovery_code_the_Owner_sets_a_new_password_and_signs_in_with_it()
    {
        (await Reset("Florian", TheRecoveryCode, NewPassword)).Succeeded();

        (await SignIn("Florian", NewPassword)).Succeeded();
        Assert.Equal(AuthErrors.CredentialsWrong, (await SignIn("Florian", OldPassword)).Failed());
    }

    [Theory]
    [InlineData("Florian", "7KQ2M-X9D4P-HT3VW-R8N6B")]
    [InlineData("Florian", "not a recovery code")]
    [InlineData("Florian", "")]
    [InlineData("", "")]
    public async Task A_wrong_recovery_code_or_username_is_refused_without_saying_which(
        string username,
        string recoveryCode
    )
    {
        Assert.Equal(
            AuthErrors.RecoveryCodeWrong,
            (await Reset(username, recoveryCode, NewPassword)).Failed()
        );

        (await SignIn("Florian", OldPassword)).Succeeded();
    }

    [Fact]
    public async Task An_unknown_username_is_refused_like_a_wrong_code() =>
        Assert.Equal(
            AuthErrors.RecoveryCodeWrong,
            (await Reset("Niko", TheRecoveryCode, NewPassword)).Failed()
        );

    [Fact]
    public async Task A_reset_gives_a_new_recovery_code_and_the_old_one_stops_working()
    {
        var newCode = (await Reset("Florian", TheRecoveryCode, NewPassword)).Succeeded();

        Assert.Matches("^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$", newCode.Value);
        Assert.NotEqual(TheRecoveryCode, newCode.Value, StringComparer.Ordinal);
        Assert.Equal(
            AuthErrors.RecoveryCodeWrong,
            (await Reset("Florian", TheRecoveryCode, "yet another long password")).Failed()
        );
        (await Reset("Florian", newCode.Value, "yet another long password")).Succeeded();
        (await SignIn("Florian", "yet another long password")).Succeeded();
    }

    [Fact]
    public async Task A_new_password_that_is_too_short_changes_nothing()
    {
        Assert.Equal(
            AuthErrors.PasswordTooShort,
            (await Reset("Florian", TheRecoveryCode, "too short")).Failed()
        );

        (await SignIn("Florian", OldPassword)).Succeeded();
        (await Reset("Florian", TheRecoveryCode, NewPassword)).Succeeded();
    }

    [Fact]
    public async Task The_username_is_not_case_sensitive()
    {
        (await Reset("fLORIAN", TheRecoveryCode, NewPassword)).Succeeded();

        Assert.Equal(Florian.Owner.Id, (await SignIn("Florian", NewPassword)).Succeeded());
    }

    [Fact]
    public async Task The_recovery_code_may_be_typed_in_lower_case_with_spaces_or_without_dashes()
    {
        var typed =
            $" {new string([.. TheRecoveryCode.Select(char.ToLowerInvariant)]).Replace('-', ' ')} ";

        (await Reset("Florian", typed, NewPassword)).Succeeded();

        Assert.Equal(Florian.Owner.Id, (await SignIn("Florian", NewPassword)).Succeeded());
    }

    [Fact]
    public async Task Of_simultaneous_resets_with_the_same_code_only_one_succeeds()
    {
        var resets = await Task.WhenAll(
            Enumerable
                .Range(0, 5)
                .Select(number =>
                    Reset("Florian", TheRecoveryCode, $"new password number {number}")
                )
        );

        Assert.Equal(1, resets.Count(reset => reset.IsSuccess));
        Assert.All(resets.Where(reset => !reset.IsSuccess), reset =>
            Assert.Equal(AuthErrors.RecoveryCodeWrong, reset.Failed())
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<RecoveryCode>> Reset(
        string username,
        string recoveryCode,
        string newPassword
    ) =>
        Use(auth =>
            auth.ResetPassword(new PasswordReset(username, recoveryCode, newPassword), Cancellation)
        );

    private Task<Result<OwnerId>> SignIn(string username, string password) =>
        Use(auth => auth.SignIn(new Credentials(username, password), Cancellation));

    private Task<T> Use<T>(Func<Auth, Task<T>> use) => host.Use(use);
}
