namespace AmberRow.Api.ErrorReporting;

using AmberRow.Api.Hosting;
using AmberRow.Application.ErrorReporting;
using Sentry.Extensibility;
using Sentry.Extensions.Logging;

internal static class ErrorReportingSetup
{
    public static WebApplicationBuilder ReportErrorsToSentryWhenConfigured(
        this WebApplicationBuilder builder
    )
    {
        var sentry = builder.Configuration.GetSection("Sentry");
        var settings = new ErrorReportingSettings(
            DsnOrNull(sentry["PwaDsn"]),
            sentry["Environment"] ?? builder.Environment.EnvironmentName,
            sentry["Release"] ?? BuildVersionSource.Current.Value
        );
        builder.Services.AddSingleton(settings);
        if (DsnOrNull(sentry["Dsn"]) is { } dsn)
        {
            builder.WebHost.UseSentry(options =>
            {
                options.Dsn = dsn;
                options.Environment = settings.Environment;
                options.Release = settings.Release;
                options.SendDefaultPii = false;
                options.MaxRequestBodySize = RequestSize.None;
                // Vercel freezes a function between requests, so queued events go out before it ends.
                options.FlushOnCompletedRequest = true;
                options.SetBeforeSend(WithoutQueryString);
                options.AddLogEntryFilter(
                    (category, level, _, _) =>
                        level < LogLevel.Warning
                        && category.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal)
                );
            });
        }
        return builder;
    }

    private static string? DsnOrNull(string? dsn) => string.IsNullOrWhiteSpace(dsn) ? null : dsn;

    private static SentryEvent WithoutQueryString(SentryEvent sentryEvent, SentryHint hint)
    {
        sentryEvent.Request.QueryString = null;
        return sentryEvent;
    }
}
