namespace AmberRow.Api.Tests.Testing;

using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Logging.Console;
using Microsoft.Extensions.Options;

public sealed class CapturedConsole(
    IOptionsMonitor<ConsoleLoggerOptions> options,
    IEnumerable<ConsoleFormatter> formatters
) : ILoggerProvider, ISupportExternalScope
{
    private readonly ConcurrentQueue<string> lines = new();

    private IExternalScopeProvider scopes = new LoggerExternalScopeProvider();

    public IReadOnlyList<string> Lines => [.. lines];

    public ILogger CreateLogger(string categoryName) => new Logger(this, categoryName);

    public void SetScopeProvider(IExternalScopeProvider scopeProvider) => scopes = scopeProvider;

    public void Dispose() { }

    private ConsoleFormatter Formatter() =>
        formatters.Single(formatter =>
            formatter.Name == (options.CurrentValue.FormatterName ?? ConsoleFormatterNames.Simple)
        );

    private sealed class Logger(CapturedConsole console, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => console.scopes.Push(state);

        public bool IsEnabled(LogLevel logLevel) => logLevel != LogLevel.None;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter
        )
        {
            using var writer = new StringWriter();
            console
                .Formatter()
                .Write(
                    new LogEntry<TState>(logLevel, category, eventId, state, exception, formatter),
                    console.scopes,
                    writer
                );
            foreach (
                var line in writer
                    .ToString()
                    .Split(Environment.NewLine, StringSplitOptions.RemoveEmptyEntries)
            )
            {
                console.lines.Enqueue(line);
            }
        }
    }
}
