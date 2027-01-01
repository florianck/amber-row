namespace AmberRow.Infrastructure.Tests.Testing;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

// The registered IBottleLookup in front of a fake Messages API.
public sealed class BottleLookups
{
    public const string ApiKey = "sk-ant-test-key";

    public FakeMessagesApi Api { get; } = new();

    public IList<string> Logs { get; } = [];

    public IList<LookupStep> Steps { get; } = [];

    public IDictionary<string, string?> Settings { get; } =
        new Dictionary<string, string?>(StringComparer.Ordinal)
        {
            ["ConnectionStrings:AmberRow"] = "Host=unused",
            ["Anthropic:ApiKey"] = ApiKey,
        };

    public async Task<Lookup> LookUp(LabelFacts facts, TimeSpan? cancelAfter = null) =>
        (await Ask(facts, cancelAfter)).Match(
            lookup => lookup,
            error => throw new InvalidOperationException(error.Code)
        );

    public async Task<Error?> Failure(LabelFacts facts) =>
        (await Ask(facts)).Match<Error?>(_ => null, error => error);

    private async Task<Result<Lookup>> Ask(LabelFacts facts, TimeSpan? cancelAfter = null)
    {
        using var cancel = CancellationTokenSource.CreateLinkedTokenSource(
            TestContext.Current.CancellationToken
        );
        cancel.CancelAfter(cancelAfter ?? Timeout.InfiniteTimeSpan);
        var registrations = new ServiceCollection()
            .AddLogging(logging => logging.AddProvider(new Collecting(Logs)))
            .AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(Settings).Build());
        registrations.ConfigureHttpClientDefaults(client =>
            client.ConfigurePrimaryHttpMessageHandler(() => new Untouched(Api)).RemoveAllLoggers()
        );
        await using var services = registrations.BuildServiceProvider();
        return await services
            .GetRequiredService<IBottleLookup>()
            .LookUp(facts, Steps.Add, cancel.Token);
    }

    // The factory disposes the handlers it builds, and the fake outlives them.
    private sealed class Untouched(FakeMessagesApi fake) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken
        ) => fake.Answer(request, cancellationToken);
    }

    private sealed class Collecting(IList<string> lines) : ILoggerProvider, ILogger
    {
        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter
        ) => lines.Add(formatter(state, exception));

        public void Dispose() { }
    }
}
