namespace AmberRow.Application.ErrorReporting;

public sealed class ErrorReporting(ErrorReportingSettings settings)
{
    public ErrorReportingSettings ForThePwa() => settings;
}
