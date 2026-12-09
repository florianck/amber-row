namespace AmberRow.Api.Tests.Logging;

using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class StructuredLogTests(PostgresServer postgres, PhotoStoreServer photoStore)
    : IAsyncLifetime
{
    private const string Password = "Correct-Horse-Battery-Staple-7";
    private const string WrongPassword = "Wrong-Horse-Battery-Staple-8";
    private const string NewPassword = "New-Horse-Battery-Staple-9";
    private const string BootstrapCode = "bootstrap-code-6a1f9c";
    private const string RecoveryCode = "RECOVERY-4F7Q-9ZXK-22MB";
    private const string InvitationToken = "invitation-token-c2VjcmV0LXRva2Vu";
    private const string PhotoContent = "PHOTO-BYTES-OF-A-BOTTLE";
    private const string RequestBodyMarker = "request-body-marker-31337";
    private const string ClaudeAnswerMarker = "claude-answer-marker-4242";

    private readonly List<string> secrets =
    [
        Password,
        WrongPassword,
        NewPassword,
        BootstrapCode,
        RecoveryCode,
        InvitationToken,
        PhotoContent,
        Convert.ToBase64String([0xFF, 0xD8, 0xFF, 0xE0, .. Encoding.UTF8.GetBytes(PhotoContent)])[
            ..24
        ],
        RequestBodyMarker,
        ClaudeAnswerMarker,
        FakeClaude.ApiKey,
    ];

    private FakeClaude? claude;

    private ProductionApp? factory;

    private ProductionApp Factory =>
        factory ?? throw new InvalidOperationException("xUnit starts the app before each test.");

    public async ValueTask InitializeAsync()
    {
        claude = await FakeClaude.Start();
        claude.Answer = FakeClaude.Recognising(ClaudeAnswerMarker);
        factory = await postgres.StartProductionApp(
            [
                new("Auth:BootstrapCode", BootstrapCode),
                new("Logging:Console:FormatterOptions:IncludeScopes", "true"),
                .. photoStore.Settings,
                .. claude.Settings,
            ],
            services =>
                services
                    .AddSingleton<CapturedConsole>()
                    .AddSingleton<ILoggerProvider>(provider =>
                        provider.GetRequiredService<CapturedConsole>()
                    )
        );
    }

    [Fact]
    public async Task The_console_log_is_one_JSON_object_per_line()
    {
        await DriveTheFlows();

        var lines = Console().Lines;
        Assert.NotEmpty(lines);
        Assert.All(lines, line =>
        {
            using var entry = JsonDocument.Parse(line);
            Assert.True(entry.RootElement.TryGetProperty("Category", out _), line);
        });
    }

    [Fact]
    public async Task Request_bodies_photos_codes_invitation_tokens_and_passwords_are_never_logged()
    {
        await DriveTheFlows();

        var log = string.Join(Environment.NewLine, Console().Lines);
        Assert.All(secrets, secret => Assert.DoesNotContain(secret, log, StringComparison.Ordinal));
    }

    [Fact]
    public void The_captured_log_includes_scopes_so_nothing_hides_in_them()
    {
        var logger = Factory.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Scoped");

        using (logger.BeginScope("scope-marker-5150"))
        {
            logger.Log(LogLevel.Warning, default, "Inside a scope.", exception: null, (state, _) =>
                state
            );
        }

        Assert.Contains(Console().Lines, line =>
            line.Contains("scope-marker-5150", StringComparison.Ordinal)
        );
    }

    public async ValueTask DisposeAsync()
    {
        if (factory is not null)
        {
            await factory.DisposeAsync();
        }

        if (claude is not null)
        {
            await claude.DisposeAsync();
        }
    }

    private CapturedConsole Console() => Factory.Services.GetRequiredService<CapturedConsole>();

    private async Task DriveTheFlows()
    {
        using var client = Factory.CreateClient(new() { BaseAddress = new("https://localhost") });
        await DriveThePasswordReset(client, await DriveTheAuthFlows(client));
        await DriveTheInvitationFlows(client);
        var photo = await DriveThePhotoUploads(client);
        await DriveTheBottleFlows(client, photo);
        await DriveTheAutofill(client, photo);
    }

    private async Task DriveTheAutofill(HttpClient client, string photo)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var allowance = await client.GetAsync(
            new Uri("/api/autofill/allowance", UriKind.Relative),
            cancellationToken
        );
        allowance.EnsureSuccessStatusCode();
        using var suggested = await client.PostAsJsonAsync(
            new Uri("/api/autofill", UriKind.Relative),
            new { Photos = new[] { photo } },
            cancellationToken
        );
        suggested.EnsureSuccessStatusCode();
        Assert.Contains(
            ClaudeAnswerMarker,
            await suggested.Content.ReadAsStringAsync(cancellationToken),
            StringComparison.Ordinal
        );
        (claude ?? throw new InvalidOperationException("The fake Claude runs.")).Status = 529;
        using var failed = await client.PostAsJsonAsync(
            new Uri("/api/autofill", UriKind.Relative),
            new { Photos = new[] { photo } },
            cancellationToken
        );
        Assert.Equal(System.Net.HttpStatusCode.ServiceUnavailable, failed.StatusCode);
    }

    private async Task<string> DriveTheAuthFlows(HttpClient client)
    {
        var cancellationToken = TestContext.Current.CancellationToken;

        using var registration = await client.PostAsJsonAsync(
            new Uri("/api/auth/register", UriKind.Relative),
            new
            {
                Username = "owner",
                Password,
                BootstrapCode,
                RequestBodyMarker,
            },
            cancellationToken
        );
        registration.EnsureSuccessStatusCode();
        var registered = await registration.Content.ReadFromJsonAsync<JsonElement>(
            cancellationToken
        );
        var recoveryCode = KeepSecret(registered.GetProperty("recoveryCode").GetString() ?? "");

        using var me = await client.GetAsync(
            new Uri("/api/auth/me", UriKind.Relative),
            cancellationToken
        );
        using var signOut = await client.PostAsync(
            new Uri("/api/auth/sign-out", UriKind.Relative),
            content: null,
            cancellationToken
        );
        using var wrongSignIn = await client.PostAsJsonAsync(
            new Uri("/api/auth/sign-in", UriKind.Relative),
            new { Username = "owner", Password = WrongPassword },
            cancellationToken
        );
        using var signIn = await client.PostAsJsonAsync(
            new Uri("/api/auth/sign-in", UriKind.Relative),
            new { Username = "owner", Password },
            cancellationToken
        );
        signIn.EnsureSuccessStatusCode();
        return recoveryCode;
    }

    private async Task DriveThePasswordReset(HttpClient client, string recoveryCode)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var wrongPasswordReset = await client.PostAsJsonAsync(
            new Uri("/api/auth/password-reset", UriKind.Relative),
            new
            {
                Username = "owner",
                RecoveryCode,
                NewPassword = WrongPassword,
            },
            cancellationToken
        );
        using var passwordReset = await client.PostAsJsonAsync(
            new Uri("/api/auth/password-reset", UriKind.Relative),
            new
            {
                Username = "owner",
                RecoveryCode = recoveryCode,
                NewPassword,
            },
            cancellationToken
        );
        passwordReset.EnsureSuccessStatusCode();
        var reset = await passwordReset.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
        KeepSecret(reset.GetProperty("recoveryCode").GetString() ?? "");
    }

    private async Task DriveTheInvitationFlows(HttpClient client)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var created = await client.PostAsync(
            new Uri("/api/auth/invitations", UriKind.Relative),
            content: null,
            cancellationToken
        );
        created.EnsureSuccessStatusCode();
        var token = (await created.Content.ReadFromJsonAsync<JsonElement>(cancellationToken))
            .GetProperty("token")
            .GetString()
            ?? "";
        secrets.Add(token);
        using var list = await client.GetAsync(
            new Uri("/api/auth/invitations", UriKind.Relative),
            cancellationToken
        );
        using var friend = Factory.CreateClient(new() { BaseAddress = new("https://localhost") });
        using var invitationLink = await friend.GetAsync(
            new Uri($"/sign-up?invitation={token}", UriKind.Relative),
            cancellationToken
        );
        using var unknownToken = await friend.PostAsJsonAsync(
            new Uri("/api/auth/register", UriKind.Relative),
            new
            {
                Username = "friend",
                Password,
                InvitationToken,
            },
            cancellationToken
        );
        using var invited = await friend.PostAsJsonAsync(
            new Uri("/api/auth/register", UriKind.Relative),
            new
            {
                Username = "friend",
                Password,
                InvitationToken = token,
            },
            cancellationToken
        );
        invited.EnsureSuccessStatusCode();
        KeepSecret(
            (await invited.Content.ReadFromJsonAsync<JsonElement>(cancellationToken))
                .GetProperty("recoveryCode")
                .GetString()
                ?? ""
        );
        await DriveTheAccountDeletion(friend);
    }

    private static async Task DriveTheAccountDeletion(HttpClient friend)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var received = await friend.GetAsync(
            new Uri("/api/auth/invitations/received", UriKind.Relative),
            cancellationToken
        );
        using var mistyped = await friend.PostAsJsonAsync(
            new Uri("/api/auth/account-deletion", UriKind.Relative),
            new { Username = "Friend", RequestBodyMarker },
            cancellationToken
        );
        using var deletion = await friend.PostAsJsonAsync(
            new Uri("/api/auth/account-deletion", UriKind.Relative),
            new { Username = "friend", RequestBodyMarker },
            cancellationToken
        );
        deletion.EnsureSuccessStatusCode();
    }

    private string KeepSecret(string recoveryCode)
    {
        secrets.AddRange([recoveryCode, recoveryCode.Replace("-", "", StringComparison.Ordinal)]);
        return recoveryCode;
    }

    private static async Task<string> DriveThePhotoUploads(HttpClient client)
    {
        using var refused = await Upload(client, Encoding.UTF8.GetBytes(PhotoContent));
        using var stored = await Upload(
            client,
            [0xFF, 0xD8, 0xFF, 0xE0, .. Encoding.UTF8.GetBytes(PhotoContent)]
        );
        stored.EnsureSuccessStatusCode();
        return (
            await stored.Content.ReadFromJsonAsync<JsonElement>(
                TestContext.Current.CancellationToken
            )
        )
            .GetProperty("key")
            .GetString()
            ?? "";
    }

    private static async Task<HttpResponseMessage> Upload(HttpClient client, byte[] bytes)
    {
        using var photo = new ByteArrayContent(bytes);
        photo.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        using var upload = new MultipartFormDataContent { { photo, "photo", "bottle.jpg" } };
        return await client.PostAsync(
            new Uri("/api/photos", UriKind.Relative),
            upload,
            TestContext.Current.CancellationToken
        );
    }

    private static async Task DriveTheBottleFlows(HttpClient client, string photo)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var cabinet = await client.PostAsJsonAsync(
            new Uri("/api/cabinets", UriKind.Relative),
            new { Name = "Zuhause" },
            cancellationToken
        );
        cabinet.EnsureSuccessStatusCode();
        var cabinetId = (await cabinet.Content.ReadFromJsonAsync<JsonElement>(cancellationToken))
            .GetProperty("id")
            .GetGuid();
        using var added = await client.PostAsJsonAsync(
            new Uri($"/api/cabinets/{cabinetId}/bottles", UriKind.Relative),
            new
            {
                Name = "Metaxa 12 Stars",
                SpiritCategory = "brandy-and-cognac",
                PrivateNote = RequestBodyMarker,
                Photos = new[] { photo },
            },
            cancellationToken
        );
        added.EnsureSuccessStatusCode();
        await DriveThePhotoChanges(client, added.Headers.Location, photo);
        using var listed = await client.GetAsync(
            new Uri($"/api/cabinets/{cabinetId}/bottles", UriKind.Relative),
            cancellationToken
        );
        using var found = await client.GetAsync(added.Headers.Location, cancellationToken);
        found.EnsureSuccessStatusCode();
        using var edited = await client.PatchAsJsonAsync(
            added.Headers.Location,
            new
            {
                Details = new
                {
                    Name = "Metaxa 12 Stars",
                    SpiritCategory = "brandy-and-cognac",
                    PrivateNote = RequestBodyMarker,
                },
                Finished = true,
            },
            cancellationToken
        );
        edited.EnsureSuccessStatusCode();
    }

    private static async Task DriveThePhotoChanges(HttpClient client, Uri? bottle, string photo)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var back = await DriveThePhotoUploads(client);
        using var addedPhoto = await client.PostAsJsonAsync(
            new Uri($"{bottle}/photos", UriKind.Relative),
            new { Key = back },
            cancellationToken
        );
        addedPhoto.EnsureSuccessStatusCode();
        using var starred = await client.PutAsJsonAsync(
            new Uri($"{bottle}/main-photo", UriKind.Relative),
            new { Key = back },
            cancellationToken
        );
        starred.EnsureSuccessStatusCode();
        using var removed = await client.DeleteAsync(
            new Uri($"{bottle}/photos/{photo}", UriKind.Relative),
            cancellationToken
        );
        removed.EnsureSuccessStatusCode();
    }
}
