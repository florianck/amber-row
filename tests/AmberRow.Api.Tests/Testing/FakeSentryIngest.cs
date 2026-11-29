namespace AmberRow.Api.Tests.Testing;

using System.IO.Compression;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class FakeSentryIngest : IAsyncDisposable
{
    private const int ProjectId = 42;

    private readonly WebApplication ingest;
    private readonly Channel<string> envelopes = Channel.CreateUnbounded<string>();

    private FakeSentryIngest(WebApplication ingest)
    {
        this.ingest = ingest;
    }

    public string Dsn { get; private set; } = "";

    public static async Task<FakeSentryIngest> Start()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        var fake = new FakeSentryIngest(builder.Build());
        fake.ingest.MapPost($"/api/{ProjectId}/envelope/", fake.Receive);
        await fake.ingest.StartAsync();
        var addresses = fake.ingest.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()
            ?? throw new InvalidOperationException("Kestrel reports no server addresses.");
        var port = new Uri(addresses.Addresses.Single()).Port;
        fake.Dsn = $"http://0123456789abcdef0123456789abcdef@127.0.0.1:{port}/{ProjectId}";
        return fake;
    }

    public async Task<(string Envelope, JsonElement Event)> NextEvent(
        CancellationToken cancellationToken
    )
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(15));
        while (true)
        {
            var envelope = await envelopes.Reader.ReadAsync(timeout.Token);
            if (EventIn(envelope) is { } sentryEvent)
            {
                return (envelope, sentryEvent);
            }
        }
    }

    public bool ReceivedAnything => envelopes.Reader.Count > 0;

    public async ValueTask DisposeAsync()
    {
        await ingest.StopAsync();
        await ingest.DisposeAsync();
    }

    private static JsonElement? EventIn(string envelope)
    {
        var lines = envelope.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        for (var item = 1; item + 1 < lines.Length; item += 2)
        {
            using var header = JsonDocument.Parse(lines[item]);
            if (header.RootElement.GetProperty("type").GetString() == "event")
            {
                using var payload = JsonDocument.Parse(lines[item + 1]);
                return payload.RootElement.Clone();
            }
        }
        return null;
    }

    private async Task<IResult> Receive(HttpRequest request)
    {
        if (request.Headers.ContentEncoding == "gzip")
        {
            await using var decompressed = new GZipStream(request.Body, CompressionMode.Decompress);
            await Record(decompressed);
        }
        else
        {
            await Record(request.Body);
        }
        return Results.Ok();
    }

    private async Task Record(Stream envelope)
    {
        using var reader = new StreamReader(envelope);
        await envelopes.Writer.WriteAsync(await reader.ReadToEndAsync());
    }
}
