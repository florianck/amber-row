using System.Globalization;
using System.Text;
using AmberRow.Application.Autofill;
using AmberRow.AutofillEval;
using AmberRow.Domain;
using AmberRow.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

var folder = new DirectoryInfo(args is [var given, ..] ? given : "eval/autofill");
var cases = EvalCase.In(folder);
if (cases.Count == 0)
{
    await Console.Error.WriteLineAsync(
        $"No eval cases in {folder.FullName}: add each photo with a JSON file of its expected fields."
    );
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

await using var services = new ServiceCollection()
    .AddLogging(logging => logging.AddSimpleConsole().SetMinimumLevel(LogLevel.Warning))
    .AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(settings).Build())
    .BuildServiceProvider();
var labels = services.GetRequiredService<ILabelReader>();

var report = new StringBuilder(
    "| Bottle | Photos | Field | Expected | Result |\n| --- | --- | --- | --- | --- |\n"
);
var failed = 0;
foreach (var evalCase in cases)
{
    var photos = new List<Photo>();
    foreach (var file in evalCase.Photos)
    {
        photos.Add(
            Photo
                .Of(await File.ReadAllBytesAsync(file.FullName))
                .Match(valid => valid, refused => throw new InvalidOperationException(refused.Code))
        );
    }

    var reading = await labels.Read(photos, labelOnly: false, CancellationToken.None);
    if (reading.IsFailure(out var error, out var read))
    {
        failed++;
        report.Append(
            CultureInfo.InvariantCulture,
            $"| {evalCase.Name} | {photos.Count} | – | – | failed: {error.Code} |\n"
        );
        continue;
    }

    foreach (var (field, expected) in evalCase.Expected)
    {
        report.Append(
            CultureInfo.InvariantCulture,
            $"| {evalCase.Name} | {photos.Count} | {field} | {expected} | {FieldVerdict.Of(expected, FieldVerdict.Read(read, field))} |\n"
        );
    }
}

if (Environment.GetEnvironmentVariable("GITHUB_STEP_SUMMARY") is { Length: > 0 } summary)
{
    await File.AppendAllTextAsync(summary, $"## Autofill eval\n\n{report}");
}

await Console.Out.WriteAsync(report.ToString());
await Console.Out.WriteLineAsync($"{cases.Count} Bottles read, {failed} readings failed.");
return failed == 0 ? 0 : 1;
