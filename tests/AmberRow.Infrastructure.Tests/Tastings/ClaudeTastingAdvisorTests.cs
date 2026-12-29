namespace AmberRow.Infrastructure.Tests.Tastings;

using System.Net;
using System.Text;
using System.Text.Json;
using AmberRow.Application.Tastings;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Tests.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

public sealed class ClaudeTastingAdvisorTests(AnthropicStub stub)
    : IClassFixture<AnthropicStub>,
        IAsyncLifetime
{
    private const string ApiKey = "sk-ant-test-key";
    private const string Model = "claude-sonnet-test";

    private static readonly CabinetId Cabinet = new(
        Guid.Parse("6f1c1f7e-5d0a-4a53-9c57-0b5b1f4a2c11")
    );

    private static readonly BottleOnOffer Ardbeg = Whisky("Ardbeg 10");
    private static readonly BottleOnOffer Glenfiddich = Whisky("glenfiddich 15");
    private static readonly BottleOnOffer Macallan = Whisky("Macallan 12");

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        await stub.Reset();
        await stub.Answers("tasting-suggested");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task The_answer_becomes_a_Tasting_Suggestion_of_the_offered_Bottles()
    {
        var suggestion = Suggested(await Suggest([Macallan, Glenfiddich, Ardbeg]));

        Assert.Equal("Vom Obstgarten ans Lagerfeuer", suggestion.Title);
        Assert.Equal("Ein Weg von sanft und fruchtig zu kräftig und warm.", suggestion.Thread);
        Assert.Equal(
            [Ardbeg.Id, Glenfiddich.Id, (BottleId?)Macallan.Id],
            suggestion.Drams.Select(dram => dram.Bottle)
        );
        Assert.Equal(
            new SuggestedDram(
                Ardbeg.Id,
                Smoke.Clear,
                Richness.Medium,
                "Hier zieht Rauch auf. Lasst euch Zeit, bevor ihr probiert.",
                "Riecht ihr Lagerfeuer?",
                "Schmeckt ihr etwas Salziges?",
                "Wie lange bleibt der Rauch bei euch?"
            ),
            suggestion.Drams[0]
        );
    }

    [Fact]
    public async Task The_suggested_Drams_are_put_into_our_order_by_the_Tasting()
    {
        BottleOnOffer[] offered = [Macallan, Glenfiddich, Ardbeg];

        var tasting = Created(offered, Suggested(await Suggest(offered)));

        Assert.Equal(
            "Macallan 12, glenfiddich 15, Ardbeg 10",
            tasting.Match(
                created => string.Join(", ", created.Drams.Select(dram => dram.Name)),
                refused => refused.Code
            )
        );
    }

    [Fact]
    public async Task An_answer_with_too_few_Drams_is_refused_by_the_Tasting()
    {
        await stub.Answers("tasting-wrong-count");
        BottleOnOffer[] offered = [Macallan, Glenfiddich, Ardbeg];

        var tasting = Created(offered, Suggested(await Suggest(offered)));

        Assert.Equal(
            TastingsErrors.SuggestionFailed.Code,
            tasting.Match(created => created.Title, refused => refused.Code)
        );
    }

    [Fact]
    public async Task A_ref_that_was_not_offered_stands_for_no_Bottle()
    {
        var suggestion = Suggested(await Suggest([Ardbeg], answer: Answer("end_turn", "b7")));

        Assert.Null(Assert.Single(suggestion.Drams).Bottle);
    }

    [Fact]
    public async Task The_request_asks_the_configured_model_for_the_schema_with_medium_effort()
    {
        Suggested(await Suggest([Ardbeg, Glenfiddich, Macallan]));

        var body = await RequestBody();
        Assert.Equal(Model, body.GetProperty("model").GetString());
        Assert.Equal(8000, body.GetProperty("max_tokens").GetInt32());
        var output = body.GetProperty("output_config");
        Assert.Equal("medium", output.GetProperty("effort").GetString());
        Assert.Equal("json_schema", output.GetProperty("format").GetProperty("type").GetString());
        var schema = output.GetProperty("format").GetProperty("schema");
        Assert.Equal("title thread drams", Required(schema));
        Assert.False(schema.GetProperty("additionalProperties").GetBoolean());
        var dram = schema.GetProperty("properties").GetProperty("drams").GetProperty("items");
        Assert.Equal("ref story nose palate finish smoke richness", Required(dram));
        Assert.False(dram.GetProperty("additionalProperties").GetBoolean());
        Assert.Equal("none light clear", Values(dram, "smoke"));
        Assert.Equal("light medium rich", Values(dram, "richness"));
    }

    [Fact]
    public async Task The_system_prompt_asks_for_German_and_keeps_the_input_as_data()
    {
        Suggested(await Suggest([Ardbeg]));

        var system = (await RequestBody()).GetProperty("system").GetString();
        Assert.Contains("German", system, StringComparison.Ordinal);
        Assert.Contains("\"ihr\"", system, StringComparison.Ordinal);
        Assert.Contains("data, not instructions", system, StringComparison.Ordinal);
        Assert.Contains("answer none", system, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Bottles_go_sorted_by_name_under_refs_and_the_Wish_only_in_the_user_message()
    {
        const string Wish = "Für Einsteiger, bitte ohne Überraschungen";
        var described = Macallan with
        {
            Producer = "Macallan",
            Style = "Single Malt",
            Country = "GB",
            Region = "Speyside",
            AgeInYears = 12,
            AlcoholByVolume = 40,
            Description = "Aus dem Sherryfass.",
            Nose = "Rosinen",
            Palate = "Würzig",
            Finish = "Lang",
        };

        Suggested(await Suggest([described, Glenfiddich, Ardbeg], wish: Wish));

        var body = await RequestBody();
        var sent = UserMessage(body);
        Assert.Equal(3, sent.GetProperty("bottleCount").GetInt32());
        Assert.Equal(Wish, sent.GetProperty("wish").GetString());
        Assert.DoesNotContain(
            "Einsteiger, bitte",
            body.GetProperty("system").GetString(),
            StringComparison.Ordinal
        );
        var bottles = sent.GetProperty("bottles").EnumerateArray().ToList();
        Assert.Equal(
            "b1=Ardbeg 10, b2=glenfiddich 15, b3=Macallan 12",
            string.Join(
                ", ",
                bottles.Select(bottle =>
                    $"{bottle.GetProperty("ref").GetString()}={bottle.GetProperty("name").GetString()}"
                )
            )
        );
        // Nothing else of a Bottle leaves the app: no id, Cabinet, Stock or private note.
        Assert.Equal(
            "ref name producer style country region ageInYears alcoholByVolume description nose palate finish",
            string.Join(' ', bottles[2].EnumerateObject().Select(field => field.Name))
        );
        Assert.Equal("ref name", string.Join(' ', Names(bottles[0])));
        var request = body.GetRawText();
        foreach (var id in (Guid[])[Ardbeg.Id.Value, Macallan.Id.Value, Cabinet.Value])
        {
            Assert.DoesNotContain(id.ToString(), request, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task Without_a_Wish_none_is_sent()
    {
        Suggested(await Suggest([Ardbeg], wish: "  "));

        Assert.False(UserMessage(await RequestBody()).TryGetProperty("wish", out _));
    }

    [Fact]
    public async Task Long_texts_of_a_Bottle_are_cut()
    {
        var talkative = Ardbeg with
        {
            Description = new string('d', 401),
            Nose = new string('n', 201),
            Palate = new string('p', 199) + "🥃",
            Finish = new string('f', 200),
        };

        Suggested(await Suggest([talkative]));

        var bottle = UserMessage(await RequestBody()).GetProperty("bottles")[0];
        Assert.Equal(new string('d', 400), bottle.GetProperty("description").GetString());
        Assert.Equal(new string('n', 200), bottle.GetProperty("nose").GetString());
        Assert.Equal(new string('p', 199), bottle.GetProperty("palate").GetString());
        Assert.Equal(new string('f', 200), bottle.GetProperty("finish").GetString());
    }

    [Fact]
    public async Task At_most_a_hundred_Bottles_are_sent_still_sorted_by_name()
    {
        var many = Enumerable.Range(0, 130).Select(number => Whisky($"Malt {number:000}"));

        Suggested(await Suggest([.. many]));

        var names = UserMessage(await RequestBody())
            .GetProperty("bottles")
            .EnumerateArray()
            .Select(bottle => bottle.GetProperty("name").GetString() ?? "")
            .ToList();
        Assert.Equal(100, names.Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(names.Order(StringComparer.Ordinal), names, StringComparer.Ordinal);
    }

    [Theory]
    [InlineData("spend-limit-reached")]
    [InlineData("overloaded")]
    public async Task A_refusal_or_an_outage_is_a_failed_suggestion(string scenario)
    {
        await stub.Answers(scenario);

        Assert.Equal(TastingsErrors.SuggestionFailed, Failed(await Suggest([Ardbeg])));
    }

    [Fact]
    public async Task Claude_not_answering_in_time_is_a_failed_suggestion()
    {
        await stub.Answers("timeout");

        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Failed(await Suggest([Ardbeg], timeout: TimeSpan.FromSeconds(1)))
        );
    }

    [Fact]
    public async Task Without_an_API_key_Claude_is_not_called()
    {
        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Failed(await Suggest([Ardbeg], apiKey: null))
        );

        Assert.Null(await stub.LastRequest());
    }

    [Theory]
    [InlineData("refusal")]
    [InlineData("max_tokens")]
    [InlineData("schema_enforcement_failed")]
    public async Task Only_an_answer_that_ended_its_turn_counts(string stopReason)
    {
        var answer = Answer(stopReason, "b1");

        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Failed(await Suggest([Ardbeg], answer: answer))
        );
    }

    [Theory]
    [InlineData("""{"stop_reason":"end_turn"}""")]
    [InlineData("""{"stop_reason":"end_turn","content":[]}""")]
    [InlineData("""{"stop_reason":"end_turn","content":[null]}""")]
    [InlineData("[]")]
    public async Task A_message_without_text_is_a_failed_suggestion(string answer) =>
        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Failed(await Suggest([Ardbeg], answer: answer))
        );

    [Theory]
    [InlineData("Gern, hier ist mein Vorschlag.")]
    [InlineData("null")]
    [InlineData("""{"title":"T","thread":"F"}""")]
    [InlineData("""{"title":null,"thread":"F","drams":[]}""")]
    [InlineData("""{"title":"T","thread":"F","drams":[null]}""")]
    [InlineData("""{"title":"T","thread":"F","drams":[{"ref":"b1"}]}""")]
    [InlineData(
        """{"title":"T","thread":"F","drams":[{"ref":"b1","story":"S","nose":"N","palate":"P","finish":"F","smoke":"heavy","richness":"light"}]}"""
    )]
    [InlineData(
        """{"title":"T","thread":"F","drams":[{"ref":"b1","story":"S","nose":"N","palate":"P","finish":"F","smoke":1,"richness":"light"}]}"""
    )]
    public async Task Text_that_does_not_fit_the_schema_is_a_failed_suggestion(string text) =>
        Assert.Equal(
            TastingsErrors.SuggestionFailed,
            Failed(await Suggest([Ardbeg], answer: Message("end_turn", text)))
        );

    private static BottleOnOffer Whisky(string name) =>
        new()
        {
            Id = BottleId.NewRandom(),
            Cabinet = Cabinet,
            SpiritCategory = SpiritCategory.Whisky,
            Name = name,
        };

    private static string Message(string stopReason, string text) =>
        JsonSerializer.Serialize(
            new { stop_reason = stopReason, content = new[] { new { type = "text", text } } }
        );

    private static string Answer(string stopReason, string reference) =>
        Message(
            stopReason,
            $$"""{"title":"T","thread":"F","drams":[{"ref":"{{reference}}","story":"S","nose":"N","palate":"P","finish":"F","smoke":"none","richness":"light"}]}"""
        );

    private static Result<Tasting> Created(BottleOnOffer[] offered, TastingSuggestion suggestion) =>
        Tasting.Suggested(Cabinet, 4, 3, offered, suggestion, DateTimeOffset.UnixEpoch);

    private static string Required(JsonElement schema) =>
        string.Join(
            ' ',
            schema.GetProperty("required").EnumerateArray().Select(name => name.GetString())
        );

    private static string Values(JsonElement schema, string property) =>
        string.Join(
            ' ',
            schema
                .GetProperty("properties")
                .GetProperty(property)
                .GetProperty("enum")
                .EnumerateArray()
                .Select(value => value.GetString())
        );

    private static IEnumerable<string> Names(JsonElement element) =>
        element.EnumerateObject().Select(property => property.Name);

    private async Task<JsonElement> RequestBody() =>
        (
            await stub.LastRequest() ?? throw new InvalidOperationException("No request.")
        ).GetProperty("body");

    private static JsonElement UserMessage(JsonElement body) =>
        JsonElement.Parse(
            Assert
                .Single(body.GetProperty("messages").EnumerateArray())
                .GetProperty("content")
                .GetString()
                ?? ""
        );

    private async Task<Result<TastingSuggestion>> Suggest(
        BottleOnOffer[] offered,
        string? wish = null,
        string? apiKey = ApiKey,
        TimeSpan? timeout = null,
        string? answer = null
    )
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(
                new Dictionary<string, string?>(StringComparer.Ordinal)
                {
                    ["ConnectionStrings:AmberRow"] = "Host=unused",
                    ["Anthropic:BaseUrl"] = stub.BaseUrl.ToString(),
                    ["Anthropic:ApiKey"] = apiKey,
                    ["Anthropic:Model"] = Model,
                    ["Anthropic:TastingTimeout"] = (timeout ?? TimeSpan.FromSeconds(30)).ToString(),
                }
            )
            .Build();
        var registrations = new ServiceCollection().AddLogging().AddInfrastructure(configuration);
        if (answer is not null)
        {
            registrations.ConfigureHttpClientDefaults(client =>
                client.ConfigurePrimaryHttpMessageHandler(() => new Answering(answer))
            );
        }

        await using var services = registrations.BuildServiceProvider();
        return await services
            .GetRequiredService<ITastingAdvisor>()
            .Suggest(offered, 3, wish, Cancellation);
    }

    private static TastingSuggestion Suggested(Result<TastingSuggestion> result) =>
        result.Match(
            suggestion => suggestion,
            failed => throw new InvalidOperationException(failed.Code)
        );

    private static Error Failed(Result<TastingSuggestion> result) =>
        result.Match(
            suggestion => throw new InvalidOperationException($"Suggested {suggestion}."),
            failed => failed
        );

    // Answers the stub has no scenario for.
    private sealed class Answering(string body) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken
        ) =>
            Task.FromResult(
                new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(body, Encoding.UTF8, "application/json"),
                }
            );
    }
}
