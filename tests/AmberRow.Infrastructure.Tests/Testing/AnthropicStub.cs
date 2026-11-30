[assembly: AssemblyFixture(typeof(AmberRow.Infrastructure.Tests.Testing.AnthropicStub))]

// The stub answers one scenario at a time, so the tests that choose one must not run concurrently.
[assembly: Xunit.v3.Parallelization(Mode = Xunit.Sdk.ParallelMode.None)]

namespace AmberRow.Infrastructure.Tests.Testing;

using System.Net.Http.Json;
using System.Text.Json;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Configurations;
using DotNet.Testcontainers.Containers;

public sealed class AnthropicStub : IAsyncLifetime
{
    private const int Port = 4010;

    private readonly IContainer container;
    private readonly HttpClient control = new();

    public AnthropicStub()
    {
        // Docker Hub rate-limits anonymous pulls; mirror.gcr.io serves the same images.
        TestcontainersSettings.HubImageNamePrefix = "mirror.gcr.io";
        container = new ContainerBuilder("node:22.23.5-alpine")
            .WithResourceMapping(DirectoryPath.Of(StubDirectory()), DirectoryPath.Of("/stub/"))
            .WithCommand("node", "/stub/server.mjs")
            .WithPortBinding(Port, assignRandomHostPort: true)
            .WithWaitStrategy(
                Wait.ForUnixContainer()
                    .UntilHttpRequestIsSucceeded(request =>
                        request.ForPort(Port).ForPath("/health")
                    )
            )
            .Build();
    }

    public Uri BaseUrl =>
        new UriBuilder("http", container.Hostname, container.GetMappedPublicPort(Port)).Uri;

    public async ValueTask InitializeAsync()
    {
        await container.StartAsync();
        control.BaseAddress = BaseUrl;
    }

    public async Task Answers(string scenario)
    {
        using var chosen = await control.PutAsJsonAsync(
            new Uri("/stub/scenario", UriKind.Relative),
            new { scenario },
            TestContext.Current.CancellationToken
        );
        chosen.EnsureSuccessStatusCode();
    }

    public async Task Reset()
    {
        using var reset = await control.DeleteAsync(
            new Uri("/stub/scenario", UriKind.Relative),
            TestContext.Current.CancellationToken
        );
        reset.EnsureSuccessStatusCode();
    }

    public async Task<JsonElement?> LastRequest()
    {
        using var last = await control.GetAsync(
            new Uri("/stub/last-request", UriKind.Relative),
            TestContext.Current.CancellationToken
        );
        return last.IsSuccessStatusCode
            ? await last.Content.ReadFromJsonAsync<JsonElement>(
                TestContext.Current.CancellationToken
            )
            : null;
    }

    public async ValueTask DisposeAsync()
    {
        control.Dispose();
        await container.DisposeAsync();
    }

    private static string StubDirectory()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (
            directory is not null && !File.Exists(Path.Combine(directory.FullName, "AmberRow.slnx"))
        )
        {
            directory = directory.Parent;
        }

        return Path.Combine(
            directory?.FullName
                ?? throw new InvalidOperationException("The tests run outside the repository."),
            "dev",
            "anthropic-stub"
        );
    }
}
