namespace AmberRow.Api.Tests.ErrorReporting;

using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Sentry;

public sealed class ErrorReportingTests(PostgresServer postgres)
{
    private const string Password = "Correct-Horse-Battery-Staple-7";
    private const string InvitationToken = "invitation-token-c2VjcmV0LXRva2Vu";
    private const string SessionCookie = "session-cookie-value-8d1f";
    private const string Credentials = "Bearer credential-value-77a0";
    private const string FailingPath = "/fails-for-error-reporting-tests";

    [Fact]
    public async Task Without_a_DSN_Sentry_is_not_started_and_the_PWA_gets_no_DSN()
    {
        await using var factory = await App(configuration: []);

        await RequestThatFails(factory);

        Assert.Null(factory.Services.GetService<IHub>());
        Assert.Null((await PwaConfiguration(factory)).GetProperty("dsn").GetString());
    }

    [Fact]
    public async Task With_a_DSN_an_unhandled_exception_reaches_Sentry_with_environment_and_release()
    {
        await using var ingest = await FakeSentryIngest.Start();
        await using var factory = await App([
            new("Sentry:Dsn", ingest.Dsn),
            new("Sentry:Environment", "preview"),
            new("Sentry:Release", "0123abc"),
        ]);

        await RequestThatFails(factory);

        var (_, sentryEvent) = await ingest.NextEvent(TestContext.Current.CancellationToken);
        Assert.Equal("preview", sentryEvent.GetProperty("environment").GetString());
        Assert.Equal("0123abc", sentryEvent.GetProperty("release").GetString());
        Assert.Contains(
            "Unhandled for the error reporting tests.",
            sentryEvent.GetProperty("exception").GetRawText(),
            StringComparison.Ordinal
        );
    }

    [Fact]
    public async Task A_captured_event_carries_no_personal_data_request_body_cookies_or_query()
    {
        await using var ingest = await FakeSentryIngest.Start();
        await using var factory = await App([new("Sentry:Dsn", ingest.Dsn)]);

        await RequestThatFails(factory);

        var (envelope, sentryEvent) = await ingest.NextEvent(TestContext.Current.CancellationToken);
        Assert.All((string[])[Password, InvitationToken, SessionCookie, Credentials], secret =>
            Assert.DoesNotContain(secret, envelope, StringComparison.Ordinal)
        );
        Assert.False(
            sentryEvent.TryGetProperty("user", out var user)
                && user.TryGetProperty("ip_address", out _)
        );
        var request = sentryEvent.GetProperty("request");
        Assert.False(request.TryGetProperty("data", out _));
        Assert.False(request.TryGetProperty("cookies", out _));
    }

    [Fact]
    public async Task With_a_PWA_DSN_the_PWA_gets_its_own_DSN_with_environment_and_release()
    {
        await using var factory = await App([
            new("Sentry:Dsn", "https://backend@o1.ingest.de.sentry.io/2"),
            new("Sentry:PwaDsn", "https://pwa@o1.ingest.de.sentry.io/3"),
            new("Sentry:Environment", "preview"),
            new("Sentry:Release", "0123abc"),
        ]);

        var configuration = await PwaConfiguration(factory);

        Assert.Equal(
            "https://pwa@o1.ingest.de.sentry.io/3",
            configuration.GetProperty("dsn").GetString()
        );
        Assert.Equal("preview", configuration.GetProperty("environment").GetString());
        Assert.Equal("0123abc", configuration.GetProperty("release").GetString());
    }

    [Fact]
    public async Task The_backend_DSN_alone_leaves_the_PWA_without_error_reporting()
    {
        await using var factory = await App([
            new("Sentry:Dsn", "https://backend@o1.ingest.de.sentry.io/2"),
        ]);

        var configuration = await PwaConfiguration(factory);

        Assert.Null(configuration.GetProperty("dsn").GetString());
    }

    private Task<ProductionApp> App(IEnumerable<KeyValuePair<string, string>> configuration) =>
        postgres.StartProductionApp(configuration, services =>
            services.AddTransient<IStartupFilter, FailingEndpoint>()
        );

    private static async Task RequestThatFails(ProductionApp factory)
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            new Uri($"{FailingPath}?invitation={InvitationToken}", UriKind.Relative)
        )
        {
            Content = JsonContent.Create(new { Username = "owner", Password }),
        };
        request.Headers.Add("Cookie", $"session={SessionCookie}");
        request.Headers.Add("Authorization", Credentials);

        await Record.ExceptionAsync(() =>
            client.SendAsync(request, TestContext.Current.CancellationToken)
        );
    }

    private static async Task<JsonElement> PwaConfiguration(ProductionApp factory)
    {
        using var client = factory.CreateClient();
        return await client.GetFromJsonAsync<JsonElement>(
            new Uri("/api/error-reporting", UriKind.Relative),
            TestContext.Current.CancellationToken
        );
    }

    private sealed class FailingEndpoint : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) =>
            app =>
            {
                app.Map(FailingPath, failing =>
                    failing.Run(async context =>
                    {
                        using var reader = new StreamReader(context.Request.Body);
                        await reader.ReadToEndAsync(context.RequestAborted);
                        throw new InvalidOperationException(
                            "Unhandled for the error reporting tests."
                        );
                    })
                );
                next(app);
            };
    }
}
