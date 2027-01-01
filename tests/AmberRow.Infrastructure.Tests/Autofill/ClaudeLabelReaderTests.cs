namespace AmberRow.Infrastructure.Tests.Autofill;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Tests.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

public sealed class ClaudeLabelReaderTests(AnthropicStub stub)
    : IClassFixture<AnthropicStub>,
        IAsyncLifetime
{
    private const string ApiKey = "sk-ant-test-key";
    private const string Model = "claude-sonnet-test";

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46];

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private static readonly byte[] Webp = "RIFF\0\0\0\0WEBP"u8.ToArray();

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await stub.Reset();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_recognised_Bottle_comes_back_field_by_field_with_its_sources()
    {
        await stub.Answers("bottle-recognised");

        Assert.Equal(
            new LabelReading
            {
                Recognised = true,
                Name = new("Lagavulin 16", FieldSource.Label),
                Producer = new("Lagavulin", FieldSource.Label),
                SpiritCategory = new(SpiritCategory.Whisky, FieldSource.Label),
                Style = new("Single Malt", FieldSource.Label),
                Country = new("GB", FieldSource.ModelKnowledge),
                Region = new("Islay", FieldSource.Label),
                AgeInYears = new(16, FieldSource.Label),
                AlcoholByVolume = new(43m, FieldSource.Label),
                Description = new(
                    "Ein kraftvoller Islay-Malt mit tiefem Torfrauch, Seeluft und einer süßen Sherry-Note.",
                    FieldSource.ModelKnowledge
                ),
                Nose = new("Torfrauch, Jod, Trockenfrüchte", FieldSource.ModelKnowledge),
                Finish = new("Lang, rauchig, warm", FieldSource.ModelKnowledge),
            },
            Read(await ReadJpeg())
        );
    }

    [Fact]
    public async Task A_photo_without_a_spirit_is_a_valid_answer_that_recognised_nothing()
    {
        await stub.Answers("nothing-recognised");

        Assert.Equal(LabelReading.NothingRecognised, Read(await ReadJpeg()));
    }

    [Fact]
    public async Task Values_that_do_not_fit_their_field_are_unknown()
    {
        await stub.Answers("odd-answer");

        Assert.Equal(
            new LabelReading
            {
                Recognised = true,
                Producer = new("Metaxa", FieldSource.Label),
                Country = new("GR", FieldSource.ModelKnowledge),
                Region = new("Scotland", FieldSource.Label),
                AlcoholByVolume = new(40.3m, FieldSource.Label),
                Finish = new("Warm", FieldSource.Label),
            },
            Read(await ReadJpeg())
        );
    }

    [Theory]
    [InlineData("spend-limit-reached")]
    [InlineData("overloaded")]
    [InlineData("no-tool-call")]
    public async Task A_refusal_an_outage_or_an_answer_outside_the_schema_is_a_failed_reading(
        string scenario
    )
    {
        await stub.Answers(scenario);

        Assert.Equal(AutofillErrors.ReadingFailed, Failed(await ReadJpeg()));
    }

    [Fact]
    public async Task A_refusal_logs_the_reason_Claude_gives()
    {
        await stub.Answers("spend-limit-reached");
        var logs = new List<string>();

        Failed(await ReadJpeg(logs: logs));

        var refusal = Assert.Single(logs);
        Assert.Contains("400", refusal, StringComparison.Ordinal);
        Assert.Contains("invalid_request_error", refusal, StringComparison.Ordinal);
        Assert.Contains("workspace API usage limits", refusal, StringComparison.Ordinal);
        Assert.DoesNotContain(ApiKey, refusal, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_success_logs_both_token_counts_and_no_content()
    {
        var logs = new List<string>();

        Read(await ReadJpeg(logs: logs));

        var success = Assert.Single(logs);
        Assert.Contains("1500 input tokens", success, StringComparison.Ordinal);
        Assert.Contains("420 output tokens", success, StringComparison.Ordinal);
        Assert.DoesNotContain("Lagavulin", success, StringComparison.Ordinal);
        Assert.DoesNotContain("record_bottle", success, StringComparison.Ordinal);
        Assert.DoesNotContain(Convert.ToBase64String(Jpeg), success, StringComparison.Ordinal);
        Assert.DoesNotContain(ApiKey, success, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Claude_not_answering_in_time_is_a_failed_reading()
    {
        await stub.Answers("timeout");

        Assert.Equal(
            AutofillErrors.ReadingFailed,
            Failed(await ReadJpeg(timeout: TimeSpan.FromSeconds(1)))
        );
    }

    [Fact]
    public async Task Claude_out_of_reach_is_a_failed_reading() =>
        Assert.Equal(
            AutofillErrors.ReadingFailed,
            Failed(await ReadJpeg(baseUrl: new Uri("http://127.0.0.1:9")))
        );

    [Fact]
    public async Task Without_an_API_key_Claude_is_not_called()
    {
        Assert.Equal(AutofillErrors.ReadingFailed, Failed(await ReadJpeg(apiKey: null)));

        Assert.Null(await stub.LastRequest());
    }

    [Fact]
    public async Task The_photo_goes_to_the_configured_model_as_base64_with_only_the_form_as_tool()
    {
        Read(await ReadJpeg());

        var request = await stub.LastRequest()
            ?? throw new InvalidOperationException("No request.");
        var headers = request.GetProperty("headers");
        Assert.Equal(ApiKey, headers.GetProperty("x-api-key").GetString());
        Assert.Equal("2023-06-01", headers.GetProperty("anthropic-version").GetString());
        var body = request.GetProperty("body");
        Assert.Equal(Model, body.GetProperty("model").GetString());
        var tool = Assert.Single(body.GetProperty("tools").EnumerateArray());
        Assert.Equal("record_bottle", tool.GetProperty("name").GetString());
        Assert.Equal("auto", body.GetProperty("tool_choice").GetProperty("type").GetString());
        // Nested objects in the input came back garbled from the model, so every field is a plain value.
        Assert.All(
            tool.GetProperty("input_schema").GetProperty("properties").EnumerateObject(),
            field =>
                Assert.DoesNotContain(
                    "\"object\"",
                    field.Value.GetRawText(),
                    StringComparison.Ordinal
                )
        );
        Assert.Contains(
            "record_bottle",
            body.GetProperty("system").GetString(),
            StringComparison.Ordinal
        );
        var image = body.GetProperty("messages")[0].GetProperty("content")[0].GetProperty("source");
        Assert.Equal("base64", image.GetProperty("type").GetString());
        Assert.Equal("image/jpeg", image.GetProperty("media_type").GetString());
        Assert.Equal(Convert.ToBase64String(Jpeg), image.GetProperty("data").GetString());
        Assert.Contains("German", body.GetProperty("system").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Every_photo_goes_as_its_own_image_in_the_given_order_before_the_request()
    {
        Read(await ReadPhotos([Jpeg, Png, Webp]));

        var body = (
            await stub.LastRequest() ?? throw new InvalidOperationException("No request.")
        ).GetProperty("body");
        var content = Assert
            .Single(body.GetProperty("messages").EnumerateArray())
            .GetProperty("content")
            .EnumerateArray()
            .ToList();
        Assert.Equal(
            "image image image text",
            string.Join(' ', content.Select(block => block.GetProperty("type").GetString()))
        );
        Assert.Equal(
            [
                ("image/jpeg", Convert.ToBase64String(Jpeg)),
                ("image/png", Convert.ToBase64String(Png)),
                ("image/webp", Convert.ToBase64String(Webp)),
            ],
            content
                .Take(3)
                .Select(block => block.GetProperty("source"))
                .Select(source =>
                    (
                        source.GetProperty("media_type").GetString(),
                        source.GetProperty("data").GetString()
                    )
                )
        );
    }

    [Fact]
    public async Task The_prompt_reads_the_photos_as_one_bottle_from_different_sides()
    {
        Read(await ReadJpeg());

        var body = (
            await stub.LastRequest() ?? throw new InvalidOperationException("No request.")
        ).GetProperty("body");
        var system = body.GetProperty("system").GetString();
        Assert.DoesNotContain("one photo", system, StringComparison.Ordinal);
        Assert.Contains("different sides", system, StringComparison.Ordinal);
        Assert.Contains("back label", system, StringComparison.Ordinal);
        Assert.Contains(
            "fromLabel the fields any of the photos shows",
            system,
            StringComparison.Ordinal
        );
        Assert.Contains("several bottles", system, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Reading_only_the_label_keeps_each_value_with_the_words_read()
    {
        await stub.Answers("label-only");

        var reading = Read(await ReadJpeg(labelOnly: true));

        Assert.Equal(
            new Suggested<string>("Lagavulin 16", FieldSource.Label, "LAGAVULIN 16"),
            reading.Name
        );
        Assert.Equal(
            new Suggested<int>(16, FieldSource.Label, "Aged 16 Years"),
            reading.AgeInYears
        );
        Assert.Equal(
            new Suggested<decimal>(43m, FieldSource.Label, "43% vol"),
            reading.AlcoholByVolume
        );
    }

    [Fact]
    public async Task The_category_and_country_come_with_the_wording_they_follow_from()
    {
        await stub.Answers("label-only");

        var reading = Read(await ReadJpeg(labelOnly: true));

        Assert.Equal(
            new Suggested<SpiritCategory>(
                SpiritCategory.Whisky,
                FieldSource.Label,
                "Single Islay Malt Scotch Whisky"
            ),
            reading.SpiritCategory
        );
        Assert.Equal(new Suggested<string>("GB", FieldSource.Label, "Scotch"), reading.Country);
    }

    [Fact]
    public async Task A_value_without_the_words_read_or_with_more_than_100_characters_is_dropped()
    {
        await stub.Answers("label-only");

        var reading = Read(await ReadJpeg(labelOnly: true));

        Assert.Null(reading.Producer);
        Assert.Null(reading.VolumeInMillilitres);
        Assert.Equal(100, reading.Region?.Quote?.Length);
    }

    [Fact]
    public async Task Reading_only_the_label_refuses_what_a_label_does_not_prove()
    {
        await stub.Answers("label-only");

        var reading = Read(await ReadJpeg(labelOnly: true));

        Assert.Null(reading.Description);
        Assert.Null(reading.Nose);
        Assert.Null(reading.Palate);
        Assert.Null(reading.Finish);
    }

    [Fact]
    public async Task Reading_only_the_label_of_a_photo_without_a_spirit_recognises_nothing()
    {
        await stub.Answers("nothing-recognised");

        Assert.Equal(LabelReading.NothingRecognised, Read(await ReadJpeg(labelOnly: true)));
    }

    [Fact]
    public async Task Reading_only_the_label_asks_for_quoted_values_and_nothing_from_memory()
    {
        await stub.Answers("label-only");

        Read(await ReadJpeg(labelOnly: true));

        var body = (
            await stub.LastRequest() ?? throw new InvalidOperationException("No request.")
        ).GetProperty("body");
        var system = body.GetProperty("system").GetString();
        Assert.DoesNotContain("know yourself", system, StringComparison.Ordinal);
        var tool = Assert.Single(body.GetProperty("tools").EnumerateArray());
        Assert.Equal(
            [
                "spiritRecognised",
                "name",
                "nameQuote",
                "producer",
                "producerQuote",
                "spiritCategory",
                "spiritCategoryQuote",
                "style",
                "styleQuote",
                "country",
                "countryQuote",
                "region",
                "regionQuote",
                "ageInYears",
                "ageInYearsQuote",
                "alcoholByVolume",
                "alcoholByVolumeQuote",
                "volumeInMillilitres",
                "volumeInMillilitresQuote",
            ],
            tool.GetProperty("input_schema")
                .GetProperty("properties")
                .EnumerateObject()
                .Select(field => field.Name),
            StringComparer.Ordinal
        );
    }

    private Task<Result<LabelReading>> ReadJpeg(
        Uri? baseUrl = null,
        string? apiKey = ApiKey,
        TimeSpan? timeout = null,
        List<string>? logs = null,
        bool labelOnly = false
    ) => ReadPhotos([Jpeg], baseUrl, apiKey, timeout, logs, labelOnly);

    private async Task<Result<LabelReading>> ReadPhotos(
        byte[][] uploads,
        Uri? baseUrl = null,
        string? apiKey = ApiKey,
        TimeSpan? timeout = null,
        List<string>? logs = null,
        bool labelOnly = false
    )
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(
                new Dictionary<string, string?>(StringComparer.Ordinal)
                {
                    ["ConnectionStrings:AmberRow"] = "Host=unused",
                    ["Anthropic:BaseUrl"] = (baseUrl ?? stub.BaseUrl).ToString(),
                    ["Anthropic:ApiKey"] = apiKey,
                    ["Anthropic:Model"] = Model,
                    ["Anthropic:Timeout"] = (timeout ?? TimeSpan.FromSeconds(30)).ToString(),
                }
            )
            .Build();
        await using var services = new ServiceCollection()
            .AddLogging(logging => logging.AddProvider(new Collecting(logs ?? [])))
            .AddInfrastructure(configuration)
            .BuildServiceProvider();
        Photo[] photos =
        [
            .. uploads.Select(upload =>
                Photo
                    .Of(upload)
                    .Match(
                        valid => valid,
                        refused => throw new InvalidOperationException(refused.Code)
                    )
            ),
        ];
        return await services
            .GetRequiredService<ILabelReader>()
            .Read(photos, labelOnly, Cancellation);
    }

    private static LabelReading Read(Result<LabelReading> reading) =>
        reading.Match(read => read, failed => throw new InvalidOperationException(failed.Code));

    private static Error Failed(Result<LabelReading> reading) =>
        reading.Match(
            read => throw new InvalidOperationException($"Read {read}."),
            failed => failed
        );

    private sealed class Collecting(List<string> logs) : ILoggerProvider
    {
        public ILogger CreateLogger(string categoryName) =>
            categoryName.EndsWith("ClaudeLabelReader", StringComparison.Ordinal)
                ? new Logger(logs)
                : NullLogger.Instance;

        public void Dispose() { }

        private sealed class Logger(List<string> logs) : ILogger
        {
            public IDisposable? BeginScope<TState>(TState state)
                where TState : notnull => null;

            public bool IsEnabled(LogLevel logLevel) => true;

            public void Log<TState>(
                LogLevel logLevel,
                EventId eventId,
                TState state,
                Exception? exception,
                Func<TState, Exception?, string> formatter
            ) => logs.Add(formatter(state, exception));
        }
    }
}
