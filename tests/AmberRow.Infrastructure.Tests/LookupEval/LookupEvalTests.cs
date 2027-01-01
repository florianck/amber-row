namespace AmberRow.Infrastructure.Tests.LookupEval;

using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using AmberRow.Infrastructure.Tests.Testing;

public sealed class LookupEvalTests : IDisposable
{
    private const StringComparison Ordinal = StringComparison.Ordinal;
    private const string Page = "https://www.masterofmalt.com/gin/heather";
    private const string LongResearch =
        """{"input_tokens":200000,"output_tokens":4000,"server_tool_use":{"web_search_requests":2}}""";

    private readonly string folder = Directory.CreateTempSubdirectory("lookup-eval").FullName;

    public void Dispose() => Directory.Delete(folder, recursive: true);

    [Fact]
    public async Task A_refused_invention_meets_its_condition_and_costs_the_long_prompt_price()
    {
        var (exitCode, output, _) = await Run(
            "invention",
            dollars: "3",
            LookupAnswers.Turn("end_turn", LongResearch, LookupAnswers.Fields(found: false))
        );

        Assert.Equal(0, exitCode);
        Assert.Contains("| every invented bottle refused | 1 of 1 | yes |", output, Ordinal);
        // 200,000 x 0.50 + 4,000 x 2.50 dollars per million, and two searches
        Assert.Contains("Spent at most 0.130 USD", output, Ordinal);
    }

    [Fact]
    public async Task An_answer_that_breaks_off_aborts_the_Lookup_and_counts_in_full()
    {
        var whole = LookupAnswers.Researched(LookupAnswers.Fields(found: false));

        var (exitCode, output, _) = await Run("gin", dollars: "3", whole[..(whole.Length / 2)]);

        Assert.Equal(0, exitCode);
        Assert.Contains("| no Lookup aborted | 1 of 1 | no |", output, Ordinal);
        Assert.Contains("Spent at most 0.300 USD", output, Ordinal);
    }

    [Fact]
    public async Task No_call_leaves_when_it_could_pass_the_limit()
    {
        var (_, output, requests) = await Run("gin", dollars: "0.29");

        Assert.Equal(0, requests);
        Assert.Contains("Spent at most 0.000 USD, stopped at the limit", output, Ordinal);
    }

    [Fact]
    public async Task A_proven_value_that_contradicts_the_expected_one_is_named()
    {
        var (_, output, _) = await Run(
            "gin",
            dollars: "3",
            LookupAnswers.Researched(
                LookupAnswers.Fetching("page", Page),
                LookupAnswers.Page("page", Page, "Heather Gin\nABV 41%\n"),
                LookupAnswers.Fields(LookupAnswers.Field("alcoholByVolume", "41", Page, "ABV 41%"))
            ),
            LookupAnswers.Judged(("alcoholByVolume", 1)),
            LookupAnswers.Researched(LookupAnswers.Fields())
        );

        Assert.Contains(
            "| no value contradicts an expected one | gin.alcoholByVolume | no |",
            output,
            Ordinal
        );
        Assert.DoesNotContain("ABV 41%", output, Ordinal);
    }

    private async Task<(int ExitCode, string Output, int Requests)> Run(
        string chosen,
        string dollars,
        params byte[][] answers
    )
    {
        await WriteCases();
        using var port = new TcpListener(IPAddress.Loopback, 0);
        port.Start();
        var address = $"http://127.0.0.1:{((IPEndPoint)port.LocalEndpoint).Port}/";
        port.Stop();
        using var claude = new HttpListener();
        claude.Prefixes.Add(address);
        claude.Start();
        var requests = 0;
        var serving = Task.Run(async () =>
        {
            foreach (var answer in answers)
            {
                var context = await claude.GetContextAsync();
                requests++;
                context.Response.ContentType = "text/event-stream";
                await context.Response.OutputStream.WriteAsync(answer);
                context.Response.Close();
            }
        });

        var start = new ProcessStartInfo("dotnet")
        {
            ArgumentList =
            {
                Path.Combine(AppContext.BaseDirectory, "AmberRow.LookupEval.dll"),
                folder,
                folder,
                Path.Combine(folder, "results"),
            },
            RedirectStandardOutput = true,
            UseShellExecute = false,
        };
        start.Environment["ANTHROPIC_API_KEY"] = "key";
        start.Environment["ANTHROPIC_BASE_URL"] = address;
        start.Environment["LOOKUP_EVAL_CASES"] = chosen;
        start.Environment["LOOKUP_EVAL_DOLLARS"] = dollars;
        start.Environment.Remove("GITHUB_STEP_SUMMARY");
        using var eval = Process.Start(start)
            ?? throw new InvalidOperationException("The eval did not start.");
        var output = await eval.StandardOutput.ReadToEndAsync(
            TestContext.Current.CancellationToken
        );
        await eval.WaitForExitAsync(TestContext.Current.CancellationToken);
        claude.Stop();
        if (requests == answers.Length)
        {
            await serving;
        }

        return (eval.ExitCode, output, requests);
    }

    private async Task WriteCases()
    {
        foreach (var unused in new[] { "photos", "unseen", "development" })
        {
            await Write(unused, "[]");
        }

        await Write(
            "invented",
            """
            [
              { "case": "invention", "name": "Glen Nowhere 15", "exists": false },
              { "case": "gin", "name": "Heather Gin", "expected": { "alcoholByVolume": ["43"] } }
            ]
            """
        );
    }

    private Task Write(string set, string cases) =>
        File.WriteAllTextAsync(Path.Combine(folder, $"{set}.json"), cases);
}
