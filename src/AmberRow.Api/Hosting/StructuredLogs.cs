namespace AmberRow.Api.Hosting;

internal static class StructuredLogs
{
    public static WebApplicationBuilder WriteJsonLogsToTheConsole(
        this WebApplicationBuilder builder
    )
    {
        builder.Logging.AddJsonConsole(console =>
        {
            console.UseUtcTimestamp = true;
            console.TimestampFormat = "O";
        });
        return builder;
    }
}
