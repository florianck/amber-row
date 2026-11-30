namespace AmberRow.Api.Bottles;

internal static partial class PhotoSweepCommand
{
    private const string Name = "sweep-photos";

    public static bool IsRequestedBy(IReadOnlyList<string> arguments) => arguments is [Name];

    public static async Task Run(IServiceProvider services, CancellationToken cancellationToken)
    {
        var logger = services
            .GetRequiredService<ILoggerFactory>()
            .CreateLogger("AmberRow.Api.Bottles.PhotoSweep");
        await using var scope = services.CreateAsyncScope();
        var report = await scope
            .ServiceProvider.GetRequiredService<Application.Bottles.Bottles>()
            .SweepPhotos(cancellationToken);
        Swept(logger, report.Kept, report.Deleted);
    }

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "The photo sweep kept {Kept} photos and deleted {Deleted}."
    )]
    private static partial void Swept(ILogger logger, int kept, int deleted);
}
