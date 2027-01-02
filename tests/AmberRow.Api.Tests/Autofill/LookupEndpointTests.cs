namespace AmberRow.Api.Tests.Autofill;

using System.Net;
using System.Text.Json.Nodes;
using AmberRow.Api.Tests.Testing;
using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using static AmberRow.Api.Tests.Autofill.Lookups;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class LookupEndpointTests(PostgresServer postgres)
{
    private static readonly Evidence[] Shop =
    [
        new(Address: "https://proof.example/metaxa", Quote: "Quoted from the shop"),
    ];

    private static readonly Lookup Proven = new(
        Found: true,
        Values: new ProvenValues
        {
            Country = new("GR", Shop),
            AgeInYears = new(Value: null, Shop),
            Nose = new("Honig, Rosine", Shop),
        }
    );

    [Fact]
    public async Task Each_step_arrives_as_a_line_of_its_own_while_the_Lookup_still_runs()
    {
        var lookup = new FakeLookup
        {
            Steps =
            [
                new LookupSearching(1),
                new LookupReading(1, "whisky.de"),
                new LookupChecking(1),
            ],
        };
        await using var app = await postgres.StartApp(lookup);
        using var florian = await SignedInFirstOwner(app);

        using var answered = await LookUp(florian);
        using var lines = await LinesOf(answered);

        Assert.Equal("application/x-ndjson", answered.Content.Headers.ContentType?.ToString());
        Assert.True(answered.Headers.CacheControl is { NoStore: true, NoTransform: true });
        Assert.Equal("no", Assert.Single(answered.Headers.GetValues("X-Accel-Buffering")));
        Assert.Equal(
            """{"step":"searching","round":1,"host":null,"result":null}""",
            await NextLine(lines)
        );
        Assert.Equal(
            """{"step":"reading","round":1,"host":"whisky.de","result":null}""",
            await NextLine(lines)
        );
        Assert.Equal(
            """{"step":"checking","round":1,"host":null,"result":null}""",
            await NextLine(lines)
        );

        lookup.Answer(FakeLookup.FoundNothing);
        Assert.StartsWith("""{"step":"done",""", await NextLine(lines), StringComparison.Ordinal);
        Assert.Null(await lines.ReadLineAsync(Cancellation));
    }

    [Fact]
    public async Task Done_carries_the_proven_values_with_their_evidence_and_nothing_else()
    {
        var lookup = FakeLookup.Answering(Proven);
        await using var app = await postgres.StartApp(lookup);
        using var florian = await SignedInFirstOwner(app);

        using var answered = await LookUp(
            florian,
            new
            {
                name = " Metaxa 12 Sterne ",
                alcoholByVolume = 40,
                producer = "",
                country = "gr",
            }
        );
        var done = (await AllLines(answered))[^1];

        var line = Assert.IsType<JsonObject>(JsonNode.Parse(done.GetRawText()));
        var result = Assert.IsType<JsonObject>(line["result"]);
        Assert.NotEmpty(result["receipt"]?.ToString() ?? "");
        result["receipt"] = "signed";
        const string evidence =
            """[{"quote":"Quoted from the shop","url":"https://proof.example/metaxa"}]""";
        Assert.Equal(
            $$$$"""{"step":"done","round":1,"host":null,"result":{"found":true,"fields":{"producer":null,"country":{"value":"GR","evidence":{{{{evidence}}}}},"region":null,"style":null,"ageInYears":{"value":null,"evidence":{{{{evidence}}}}},"alcoholByVolume":null,"description":null,"nose":{"value":"Honig, Rosine","evidence":{{{{evidence}}}}},"palate":null,"finish":null},"receipt":"signed","allowance":{"remaining":9,"total":10,"month":"2026-11"}}}""",
            line.ToJsonString()
        );
        Assert.Equal(
            new LabelFacts("Metaxa 12 Sterne") { AlcoholByVolume = 40, Country = "GR" },
            lookup.Asked
        );
    }

    [Fact]
    public async Task The_Receipt_of_a_Lookup_gives_the_saved_values_their_web_Proof()
    {
        await using var app = await postgres.StartApp(FakeLookup.Answering(Proven));
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        using var answered = await LookUp(florian);
        var receipt = (await AllLines(answered))[^1]
            .GetProperty("result")
            .GetProperty("receipt")
            .GetString();

        var added = await Json(
            await Add(
                florian,
                cabinet,
                new
                {
                    name = "Metaxa 12 Sterne",
                    spiritCategory = "brandy-and-cognac",
                    country = "GR",
                    receipts = new[] { receipt },
                }
            )
        );

        var proofs = added
            .GetProperty("proofs")
            .EnumerateArray()
            .ToDictionary(
                proof => proof.GetProperty("field").GetString() ?? "",
                StringComparer.Ordinal
            );
        Assert.Equal("web", proofs["country"].GetProperty("kind").GetString());
        Assert.Equal("2026-11-29", proofs["country"].GetProperty("readOn").GetString());
        Assert.True(proofs["age-in-years"].GetProperty("noAgeStatement").GetBoolean());
    }

    [Fact]
    public async Task The_last_step_is_repeated_while_the_Lookup_is_silent()
    {
        var lookup = new FakeLookup { Steps = [new LookupReading(1, "whisky.de")] };
        await using var app = await postgres.StartApp(
            lookup,
            ("Autofill:LookupHeartbeat", "00:00:00.050")
        );
        using var florian = await SignedInFirstOwner(app);

        using var answered = await LookUp(florian);
        using var lines = await LinesOf(answered);

        const string reading = """{"step":"reading","round":1,"host":"whisky.de","result":null}""";
        Assert.Equal(reading, await NextLine(lines));
        Assert.Equal(reading, await NextLine(lines));
        lookup.Answer(FakeLookup.FoundNothing);
    }

    [Theory]
    [InlineData("""{"name":"  "}""", "autofill.name-invalid")]
    [InlineData("""{}""", "autofill.name-invalid")]
    [InlineData("""{"name":"M","country":"XX"}""", "autofill.value-invalid")]
    [InlineData("""{"name":"M","alcoholByVolume":101}""", "autofill.value-invalid")]
    [InlineData("""{"name":"M","ageInYears":0}""", "autofill.value-invalid")]
    public async Task An_invalid_name_or_value_is_a_problem_and_no_stream(string body, string code)
    {
        var lookup = FakeLookup.Answering(FakeLookup.FoundNothing);
        await using var app = await postgres.StartApp(lookup);
        using var florian = await SignedInFirstOwner(app);

        using var refused = await LookUp(florian, JsonNode.Parse(body));

        await AssertProblem(refused, HttpStatusCode.BadRequest, code);
        Assert.Equal(0, lookup.TimesAsked);
        Assert.Equal(10, await LookupsLeft(florian));
    }

    [Fact]
    public async Task A_Lookup_is_only_for_a_signed_in_Owner()
    {
        await using var app = await postgres.StartApp(new FakeLookup());
        using var stranger = app.CreateBrowser();

        using var refused = await LookUp(stranger);

        await AssertProblem(refused, HttpStatusCode.Unauthorized, "auth.signed-out");
    }
}
