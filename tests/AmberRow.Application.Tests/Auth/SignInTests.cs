namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;

public sealed class SignInTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";
    private OwnerId? florian;

    private OwnerId Florian =>
        florian ?? throw new InvalidOperationException("Florian registers before each test.");

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = (
            await Use(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration("Florian", Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        ).Match(
            registered => registered.Owner.Id,
            error => throw new InvalidOperationException(error.Code)
        );
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task An_Owner_signs_in_with_their_username_and_password() =>
        Assert.Equal(Florian, (await SignIn("Florian", Password)).Succeeded());

    [Fact]
    public async Task The_username_is_not_case_sensitive() =>
        Assert.Equal(Florian, (await SignIn("florian", Password)).Succeeded());

    [Theory]
    [InlineData("Florian", "correct horse battery!")]
    [InlineData("Florian", "")]
    [InlineData("Niko", Password)]
    [InlineData("", "")]
    public async Task A_wrong_username_or_password_is_refused_without_saying_which(
        string username,
        string password
    ) => Assert.Equal(AuthErrors.CredentialsWrong, (await SignIn(username, password)).Failed());

    [Fact]
    public async Task An_Owner_who_no_longer_exists_is_unknown()
    {
        await host.ResetDatabase();

        Assert.Equal(
            AuthErrors.OwnerUnknown,
            (await Use(auth => auth.Me(Florian, Cancellation))).Failed()
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<OwnerId>> SignIn(string username, string password) =>
        Use(auth => auth.SignIn(new Credentials(username, password), Cancellation));

    private Task<T> Use<T>(Func<Auth, Task<T>> use) => host.Use(use);
}
