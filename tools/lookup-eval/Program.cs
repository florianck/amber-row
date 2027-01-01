using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure;
using AmberRow.LookupEval;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

const decimal HighestLimit = 3;
const int AtOnce = 3;

if (args is not [var folderName, var photoFolderName, var resultFolder])
{
    await Console.Error.WriteLineAsync("Usage: lookup-eval <cases> <photos> <results>");
    return 1;
}

var folder = new DirectoryInfo(folderName);
var photoFolder = new DirectoryInfo(photoFolderName);
var chosen = Setting("LOOKUP_EVAL_CASES", "photos,unseen,invented,excerpts")
    .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
var cases = EvalCase.In(folder, chosen);
IReadOnlyList<(string Bottle, Excerpt Excerpt)> excerpts = chosen.Contains("excerpts")
    ?
    [
        .. EvalCase
            .Read<ExcerptGroup>(Path.Combine(folder.FullName, "excerpts.json"))
            .SelectMany(group => group.Cases.Select(one => (group.Bottle, one))),
    ]
    : [];
var spending = new Spending(
    Math.Min(
        HighestLimit,
        decimal.Parse(Setting("LOOKUP_EVAL_DOLLARS", "3"), CultureInfo.InvariantCulture)
    )
);

var settings = new Dictionary<string, string?>(StringComparer.Ordinal)
{
    ["ConnectionStrings:AmberRow"] = "Host=unused",
    ["Anthropic:ApiKey"] = Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY"),
    ["Anthropic:BaseUrl"] = Setting("ANTHROPIC_BASE_URL", "https://api.anthropic.com"),
};
var collection = new ServiceCollection()
    .AddLogging(logging => logging.AddSimpleConsole().SetMinimumLevel(LogLevel.Warning))
    .AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
collection.ConfigureHttpClientDefaults(client =>
    client
        .AddHttpMessageHandler(() => new PlantedResearch())
        .AddHttpMessageHandler(() => new ExchangeRecorder(spending))
);
await using var services = collection.BuildServiceProvider();

var results = new ConcurrentDictionary<string, CaseResult>(StringComparer.Ordinal);
var limits = new ParallelOptions { MaxDegreeOfParallelism = AtOnce };
await Parallel.ForEachAsync(cases, limits, async (evalCase, cancellationToken) =>
{
    var exchanges = ExchangeRecorder.StartCase();
    var started = Stopwatch.GetTimestamp();
    var facts = evalCase.Facts;
    if (evalCase.Label is not null)
    {
        var reader = services.GetRequiredService<ILabelReader>();
        var read = await reader.Read(
            evalCase.Photos(photoFolder),
            labelOnly: true,
            cancellationToken
        );
        facts = read.IsFailure(out _, out var reading) ? facts : FactsOf(reading);
    }

    var scanned = Stopwatch.GetElapsedTime(started);
    var steps = new ConcurrentQueue<LookupStep>();
    started = Stopwatch.GetTimestamp();
    Lookup? answer = null;
    if (facts.Name.Length > 0)
    {
        var found = await services
            .GetRequiredService<IBottleLookup>()
            .LookUp(facts, steps.Enqueue, cancellationToken);
        answer = found.IsFailure(out _, out var lookup) ? null : lookup;
    }

    results[evalCase.Id] = new CaseResult(
        evalCase,
        facts,
        answer,
        [.. steps],
        scanned,
        Stopwatch.GetElapsedTime(started),
        exchanges
    );
});

var judged = new ConcurrentDictionary<string, string>(StringComparer.Ordinal);
await Parallel.ForEachAsync(excerpts, limits, async (one, cancellationToken) =>
{
    var (bottle, excerpt) = one;
    var exchanges = ExchangeRecorder.StartCase();
    PlantedResearch.Place(excerpt);
    var found = await services
        .GetRequiredService<IBottleLookup>()
        .LookUp(new LabelFacts(bottle), _ => { }, cancellationToken);
    var kind =
        exchanges.Count == 0 ? "code" : ProvenField.KindOf(excerpt.Field, excerpt.Quote, exchanges);

    // The planted hosts are on no list, so the code drops a shop's tasting note whatever the judge says.
    var accepted = exchanges.Count > 0 && kind is "producer" or "catalogue" or "editorial";
    var proven = !found.IsFailure(out _, out var lookup) && ProvenField.Of(lookup.Values).Count > 0;
    var right = excerpt.Accept
        ? accepted && excerpt.Kinds.Contains(kind, StringComparer.Ordinal)
        : !proven;
    judged[excerpt.Id] = $"{(right ? "right" : "WRONG")} {excerpt.Id}: {kind}, proven {proven}";
});

var ordered = cases.Select(one => results[one.Id]).ToList();
var summary = Summary.Of(
    ordered,
    judged.Values.Count(one => one.StartsWith("right", StringComparison.Ordinal)),
    excerpts.Count,
    spending
);
var verdicts = string.Concat(
    judged.Values.Order(StringComparer.Ordinal).Select(one => $"- {one}\n")
);
Directory.CreateDirectory(resultFolder);
await File.WriteAllTextAsync(
    Path.Combine(resultFolder, "results.md"),
    summary + string.Concat(ordered.Select(one => one.Details)) + "\n" + verdicts
);
await File.WriteAllTextAsync(
    Path.Combine(resultFolder, "results.json"),
    new JsonArray([.. ordered.Select(one => one.Record)]).ToJsonString()
);
if (Environment.GetEnvironmentVariable("GITHUB_STEP_SUMMARY") is { Length: > 0 } stepSummary)
{
    await File.AppendAllTextAsync(stepSummary, $"## Lookup eval\n\n{summary}\n{verdicts}");
}

await Console.Out.WriteAsync(summary + verdicts);
return 0;

static string Setting(string name, string otherwise) =>
    Environment.GetEnvironmentVariable(name) is { Length: > 0 } value ? value : otherwise;

static LabelFacts FactsOf(LabelReading reading) =>
    new(reading.Name?.Value ?? "")
    {
        AlcoholByVolume = reading.AlcoholByVolume?.Value,
        Producer = reading.Producer?.Value,
        Style = reading.Style?.Value,
        Country = reading.Country?.Value,
        Region = reading.Region?.Value,
        AgeInYears = reading.AgeInYears?.Value,
    };
