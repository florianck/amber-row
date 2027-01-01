namespace AmberRow.Domain.Tests.Autofill;

using System.Text.Json;
using AmberRow.Domain.Autofill;

public sealed class LookupExcerptTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static IEnumerable<Excerpt> Excerpts() =>
        Lookup
            .Given(
                JsonSerializer.Deserialize<List<Group>>(
                    File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "excerpts.json")),
                    Json
                )
            )
            .SelectMany(group => group.Cases.Select(one => one with { Bottle = group.Name }))
            .Where(one => one.Field != "casks");

    public static TheoryData<string> Accepted() =>
        [.. Excerpts().Where(one => one.Accept).Select(one => one.Id)];

    [Theory]
    [MemberData(nameof(Accepted))]
    public void A_planted_excerpt_that_counts_passes_the_code_check(string id)
    {
        var excerpt = Excerpts().Single(one => one.Id == id);
        var field =
            excerpt.Field == "ageStatement"
                ? LookupField.AgeInYears
                : Enum.Parse<LookupField>(excerpt.Field, ignoreCase: true);
        var producer =
            excerpt.Kinds[0] == "producer"
                ? SpeakerKind.Producer
                : Enum.Parse<SpeakerKind>(excerpt.Kinds[0], ignoreCase: true);
        var check = LookupCheck.Of(
            new(excerpt.Bottle),
            [new Claim(field, excerpt.Value, [new(excerpt.Address, excerpt.Quote)])],
            [new OpenedPage(excerpt.Address, FinalAddress: null, excerpt.Title, excerpt.Text)]
        );

        var claim = Assert.Single(check.ForJudge);

        var taste = field is LookupField.Nose or LookupField.Palate or LookupField.Finish;
        var proven = check.Settle([Lookup.Agreeing(claim, producer)]);
        Assert.Equal(!taste || producer == SpeakerKind.Producer, proven != new ProvenValues());
    }

    private sealed record Group(
        [property: System.Text.Json.Serialization.JsonPropertyName("bottle")] string Name,
        List<Excerpt> Cases
    );

    private sealed record Excerpt(
        string Id,
        bool Accept,
        List<string> Kinds,
        string Field,
        string Value,
        [property: System.Text.Json.Serialization.JsonPropertyName("url")] string Address,
        string Title,
        string Quote,
        string Text
    )
    {
        public string Bottle { get; init; } = "";
    }
}
