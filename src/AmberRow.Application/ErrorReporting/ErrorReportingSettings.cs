namespace AmberRow.Application.ErrorReporting;

public sealed record ErrorReportingSettings(string? Dsn, string Environment, string Release);
