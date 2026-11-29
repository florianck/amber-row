namespace AmberRow.Application.Tests.Auth;

using AmberRow.Application.Auth;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using Npgsql;

public sealed class FirstOwnerRegistrationTests(AmberRowTestHost host) : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    public ValueTask InitializeAsync() => new(host.ResetDatabase());

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task The_first_Owner_registers_with_the_bootstrap_code_and_is_known_by_their_username()
    {
        var registered = (await Register("florian")).Succeeded();

        Assert.Equal("florian", registered.Owner.Username);
        var me = (await Use(auth => auth.Me(registered.Owner.Id, Cancellation))).Succeeded();
        Assert.Equal(registered.Owner, me);
    }

    [Fact]
    public async Task The_registration_shows_a_one_time_recovery_code() =>
        Assert.Matches(
            "^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$",
            (await Register("florian")).Succeeded().RecoveryCode.Value
        );

    [Fact]
    public async Task The_recovery_code_is_stored_only_as_its_hash()
    {
        var code = (await Register("florian")).Succeeded().RecoveryCode;

        var stored = await EverythingStoredAbout("florian");

        Assert.DoesNotContain(code.Value, stored, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(
            code.Value.Replace("-", "", StringComparison.Ordinal),
            stored,
            StringComparison.OrdinalIgnoreCase
        );
        Assert.Contains(code.Hash().Value, stored, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Once_an_Owner_exists_the_bootstrap_code_registers_nobody_else()
    {
        (await Register("florian")).Succeeded();

        Assert.Equal(AuthErrors.BootstrapClosed, (await Register("niko")).Failed());
        Assert.Equal(AuthErrors.CredentialsWrong, (await SignIn("niko", Password)).Failed());
    }

    [Fact]
    public async Task A_wrong_bootstrap_code_registers_nobody()
    {
        Assert.Equal(
            AuthErrors.BootstrapCodeWrong,
            (await Register("florian", bootstrapCode: "guessed")).Failed()
        );

        (await Register("florian")).Succeeded();
    }

    [Theory]
    [InlineData("fl", Password, "auth.username-invalid")]
    [InlineData("florian", "too short", "auth.password-too-short")]
    public async Task An_invalid_username_or_password_registers_nobody(
        string username,
        string password,
        string code
    )
    {
        Assert.Equal(code, (await Register(username, password)).Failed().Code);

        (await Register("florian")).Succeeded();
    }

    [Fact]
    public async Task Of_simultaneous_registrations_with_the_bootstrap_code_only_one_succeeds()
    {
        var registrations = await Task.WhenAll(
            Enumerable.Range(0, 5).Select(number => Register($"owner{number}"))
        );

        Assert.Equal(1, registrations.Count(registration => registration.IsSuccess));
        Assert.All(registrations.Where(registration => !registration.IsSuccess), registration =>
            Assert.Equal(AuthErrors.BootstrapClosed, registration.Failed())
        );
    }

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private Task<Result<RegisteredOwner>> Register(
        string username,
        string password = Password,
        string bootstrapCode = AmberRowTestHost.BootstrapCode
    ) =>
        Use(auth =>
            auth.RegisterFirstOwner(
                new FirstOwnerRegistration(username, password, bootstrapCode),
                Cancellation
            )
        );

    private Task<Result<OwnerId>> SignIn(string username, string password) =>
        Use(auth => auth.SignIn(new Credentials(username, password), Cancellation));

    private Task<T> Use<T>(Func<Auth, Task<T>> use) => host.Use(use);

    private async Task<string> EverythingStoredAbout(string username)
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            "SELECT row_to_json(owners)::text FROM owners WHERE user_name = @username",
            connection
        );
        command.Parameters.AddWithValue("username", username);
        return (string?)await command.ExecuteScalarAsync(Cancellation)
            ?? throw new InvalidOperationException($"No Owner '{username}' is stored.");
    }
}
