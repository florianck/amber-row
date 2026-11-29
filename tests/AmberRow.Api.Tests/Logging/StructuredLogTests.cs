namespace AmberRow.Api.Tests.Logging;

using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class StructuredLogTests : IDisposable
{
    private const string Password = "Correct-Horse-Battery-Staple-7";
    private const string RecoveryCode = "RECOVERY-4F7Q-9ZXK-22MB";
    private const string InvitationToken = "invitation-token-c2VjcmV0LXRva2Vu";
    private const string PhotoContent = "PHOTO-BYTES-OF-A-BOTTLE";
    private const string RequestBodyMarker = "request-body-marker-31337";

    private static readonly string[] Secrets =
    [
        Password,
        RecoveryCode,
        InvitationToken,
        PhotoContent,
        RequestBodyMarker,
    ];

    private readonly ProductionApp factory = new(services =>
        services
            .AddSingleton<CapturedConsole>()
            .AddSingleton<ILoggerProvider>(provider =>
                provider.GetRequiredService<CapturedConsole>()
            )
    );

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
    public async Task Request_bodies_photos_recovery_codes_invitation_tokens_and_passwords_are_never_logged()
    {
        await DriveTheFlows();

        var log = string.Join(Environment.NewLine, Console().Lines);
        Assert.All(Secrets, secret => Assert.DoesNotContain(secret, log, StringComparison.Ordinal));
    }

    public void Dispose() => factory.Dispose();

    private CapturedConsole Console() => factory.Services.GetRequiredService<CapturedConsole>();

    private async Task DriveTheFlows()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var client = factory.CreateClient();

        using var registration = await client.PostAsJsonAsync(
            new Uri("/api/auth/register", UriKind.Relative),
            new
            {
                Username = "owner",
                Password,
                InvitationToken,
                RequestBodyMarker,
            },
            cancellationToken
        );
        using var passwordReset = await client.PostAsJsonAsync(
            new Uri("/api/auth/password-reset", UriKind.Relative),
            new
            {
                Username = "owner",
                RecoveryCode,
                NewPassword = Password,
            },
            cancellationToken
        );
        using var invitationLink = await client.GetAsync(
            new Uri($"/sign-up?invitation={InvitationToken}", UriKind.Relative),
            cancellationToken
        );
        using var photo = new ByteArrayContent(Encoding.UTF8.GetBytes(PhotoContent));
        photo.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        using var upload = new MultipartFormDataContent { { photo, "photo", "bottle.jpg" } };
        using var photoUpload = await client.PostAsync(
            new Uri("/api/photos", UriKind.Relative),
            upload,
            cancellationToken
        );
    }
}
