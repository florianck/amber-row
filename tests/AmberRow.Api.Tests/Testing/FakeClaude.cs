namespace AmberRow.Api.Tests.Testing;

using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

public sealed class FakeClaude : IAsyncDisposable
{
    public const string ApiKey = "sk-ant-fake-claude-key";

    private readonly WebApplication messages;

    private FakeClaude(WebApplication messages)
    {
        this.messages = messages;
    }

    public Uri BaseUrl { get; private set; } = new("http://127.0.0.1");

    public int Status { get; set; } = StatusCodes.Status200OK;

    public string Answer { get; set; } = Recognising("Lagavulin 16");

    public IEnumerable<KeyValuePair<string, string>> Settings =>
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["Anthropic:BaseUrl"] = BaseUrl.ToString(),
            ["Anthropic:ApiKey"] = ApiKey,
        };

    public static string Recognising(string name) => $$$$"""
        {"type":"message","role":"assistant","stop_reason":"tool_use","content":[{"type":"tool_use","id":"toolu_1","name":"record_bottle","input":{
        "spiritRecognised":true,
        "name":{"value":"{{{{name}}}}","source":"label"},
        "spiritCategory":{"value":"whisky","source":"label"},
        "country":{"value":"GB","source":"model-knowledge"},
        "alcoholByVolume":{"value":43,"source":"label"},
        "region":{"value":null,"source":"model-knowledge"}}}]}
        """;

    public static async Task<FakeClaude> Start()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        var fake = new FakeClaude(builder.Build());
        fake.messages.MapPost("/v1/messages", fake.Respond);
        await fake.messages.StartAsync();
        var addresses = fake.messages.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()
            ?? throw new InvalidOperationException("Kestrel reports no server addresses.");
        fake.BaseUrl = new Uri(addresses.Addresses.Single());
        return fake;
    }

    public async ValueTask DisposeAsync()
    {
        await messages.StopAsync();
        await messages.DisposeAsync();
    }

    private IResult Respond() => Results.Text(Answer, "application/json", statusCode: Status);
}
