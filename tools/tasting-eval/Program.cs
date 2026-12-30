using System.Diagnostics;
using System.Globalization;
using System.Text;
using AmberRow.Application.Tastings;
using AmberRow.Infrastructure;
using AmberRow.TastingEval;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var folder = new DirectoryInfo(args is [var given, ..] ? given : "eval/tasting");
var cases = EvalCase.In(folder);
if (cases.Count == 0)
{
    await Console.Error.WriteLineAsync($"No eval cases in {folder.FullName}.");
    return 1;
}

var settings = new Dictionary<string, string?>(StringComparer.Ordinal)
{
    ["ConnectionStrings:AmberRow"] = "Host=unused",
    ["Anthropic:ApiKey"] = Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY"),
};
if (Environment.GetEnvironmentVariable("ANTHROPIC_MODEL") is { Length: > 0 } model)
{
    settings["Anthropic:Model"] = model;
}

if (Environment.GetEnvironmentVariable("ANTHROPIC_BASE_URL") is { Length: > 0 } baseUrl)
{
    settings["Anthropic:BaseUrl"] = baseUrl;
}

var exchange = new Exchange();
var collection = new ServiceCollection()
    .AddLogging(logging => logging.AddSimpleConsole().SetMinimumLevel(LogLevel.Warning))
    .AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
collection.ConfigureHttpClientDefaults(client =>
    client.AddHttpMessageHandler(() => new ExchangeRecorder(exchange))
);
await using var services = collection.BuildServiceProvider();
var advisor = services.GetRequiredService<ITastingAdvisor>();

var reports = new List<CaseReport>();
foreach (var evalCase in cases)
{
    exchange.Status = null;
    exchange.Body = "";
    var started = Stopwatch.GetTimestamp();
    var answer = await advisor.Suggest(
        evalCase.Offered,
        evalCase.Count,
        evalCase.Wish,
        CancellationToken.None
    );
    reports.Add(
        new CaseReport(
            evalCase,
            answer,
            new Exchange { Status = exchange.Status, Body = exchange.Body },
            Stopwatch.GetElapsedTime(started)
        )
    );
}

var report = new StringBuilder(
    "| Case | Accepted | Order | Smoke | Input tokens | Output tokens (thinking) | Seconds | US cent |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n"
);
foreach (var caseReport in reports)
{
    report.Append(caseReport.Row);
}

foreach (var caseReport in reports)
{
    report.Append(caseReport.Texts);
}

if (Environment.GetEnvironmentVariable("GITHUB_STEP_SUMMARY") is { Length: > 0 } summary)
{
    await File.AppendAllTextAsync(summary, $"## Tasting eval\n\n{report}");
}

await Console.Out.WriteAsync(report.ToString());
var failed = reports.Count(caseReport => !caseReport.Passed);
await Console.Out.WriteLineAsync(
    string.Create(CultureInfo.InvariantCulture, $"{reports.Count} cases, {failed} failed.")
);
return failed == 0 ? 0 : 1;
