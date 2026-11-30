namespace AmberRow.Api.Tests.Bottles;

using System.Diagnostics;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;

public sealed class PhotoSweepCommandTests(PostgresServer postgres, PhotoStoreServer photoStore)
{
    private static readonly TimeSpan CommandTimeout = TimeSpan.FromMinutes(1);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task The_app_sweeps_photos_as_a_one_off_command_configured_by_the_environment_and_logs_only_counts()
    {
        var bucket = await photoStore.CreateEmptyBucket();
        string[] uploads = [NewPhotoKey(), NewPhotoKey()];
        foreach (var upload in uploads)
        {
            await photoStore.Put(bucket, upload);
        }

        var swept = await SweepPhotos([
            new("ConnectionStrings__AmberRow", await postgres.CreateMigratedDatabase()),
            .. photoStore.EnvironmentFor(bucket),
        ]);

        Assert.True(swept.ExitCode == 0, swept.Output);
        var report = Assert.Single(swept.Lines, line =>
            line.GetProperty("Category").GetString() == "AmberRow.Api.Bottles.PhotoSweep"
        );
        Assert.Equal(2, report.GetProperty("State").GetProperty("Kept").GetInt32());
        Assert.Equal(0, report.GetProperty("State").GetProperty("Deleted").GetInt32());
        Assert.All(uploads, upload =>
            Assert.DoesNotContain(upload, swept.Output, StringComparison.Ordinal)
        );
        foreach (var upload in uploads)
        {
            Assert.True(await photoStore.Holds(bucket, upload));
        }
    }

    [Fact]
    public async Task The_command_fails_while_the_photo_store_is_not_configured()
    {
        var swept = await SweepPhotos([
            new("ConnectionStrings__AmberRow", await postgres.CreateMigratedDatabase()),
        ]);

        Assert.NotEqual(0, swept.ExitCode);
        Assert.Contains("PhotoStore:", swept.Output, StringComparison.Ordinal);
    }

    private static string NewPhotoKey() => Guid.NewGuid().ToString("N");

    private static async Task<CommandRun> SweepPhotos(
        IEnumerable<KeyValuePair<string, string>> environment
    )
    {
        var app = typeof(Program).Assembly.Location;
        var start = new ProcessStartInfo(
            Environment.GetEnvironmentVariable("DOTNET_HOST_PATH") ?? "dotnet"
        )
        {
            ArgumentList = { app, "sweep-photos" },
            WorkingDirectory = Path.GetDirectoryName(app),
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        start.Environment["ASPNETCORE_ENVIRONMENT"] = "Production";
        start.Environment["DOTNET_ENVIRONMENT"] = "Production";
        foreach (var (name, value) in environment)
        {
            start.Environment[name] = value;
        }

        using var process = Process.Start(start)
            ?? throw new InvalidOperationException("The app did not start.");
        var output = process.StandardOutput.ReadToEndAsync(Cancellation);
        var errors = process.StandardError.ReadToEndAsync(Cancellation);
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        timeout.CancelAfter(CommandTimeout);
        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            process.Kill(entireProcessTree: true);
            throw;
        }

        return new CommandRun(process.ExitCode, await output + await errors);
    }

    private sealed record CommandRun(int ExitCode, string Output)
    {
        public IEnumerable<JsonElement> Lines =>
            Output
                .Split('\n', StringSplitOptions.RemoveEmptyEntries)
                .Where(line => line.StartsWith('{'))
                .Select(line => JsonDocument.Parse(line).RootElement);
    }
}
