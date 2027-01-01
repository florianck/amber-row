namespace AmberRow.LookupEval;

using System.Text.Json;
using System.Text.Json.Serialization;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

internal sealed record EvalCase
{
    private static readonly JsonSerializerOptions Format = new(JsonSerializerDefaults.Web)
    {
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    };

    private static readonly string[] Sets = ["photos", "unseen", "invented", "development"];

    private static readonly string[] PhotoExtensions = [".jpg", ".webp"];

    [JsonPropertyName("case")]
    public required string Id { get; init; }

    public string? Name { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    /// <summary>The Autofill eval's case whose photos are scanned first.</summary>
    public string? Label { get; init; }

    public bool Exists { get; init; } = true;

    public IReadOnlyDictionary<string, IReadOnlyList<string>> Expected { get; init; } =
        new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);

    public LabelFacts Facts => new(Name ?? "") { AlcoholByVolume = AlcoholByVolume };

    // A chosen word is the name of a set, such as "unseen", or of a single case.
    public static IReadOnlyList<EvalCase> In(DirectoryInfo folder, IReadOnlyList<string> chosen) =>
        [
            .. Sets.SelectMany(set =>
                Read<EvalCase>(Path.Combine(folder.FullName, $"{set}.json"))
                    .Where(one =>
                        chosen.Contains(set, StringComparer.Ordinal)
                        || chosen.Contains(one.Id, StringComparer.Ordinal)
                    )
            ),
        ];

    public static IReadOnlyList<T> Read<T>(string path) =>
        JsonSerializer.Deserialize<List<T>>(File.ReadAllText(path), Format)
        ?? throw new InvalidOperationException($"{path} holds no cases.");

    public IReadOnlyList<Photo> Photos(DirectoryInfo folder) =>
        [
            .. Enumerable
                .Range(1, Photo.MaximumPerBottle)
                .Select(number => number == 1 ? Label : $"{Label}.{number}")
                .SelectMany(name =>
                    PhotoExtensions.Select(extension =>
                        Path.Combine(folder.FullName, name + extension)
                    )
                )
                .Where(File.Exists)
                .Select(PhotoIn),
        ];

    private static Photo PhotoIn(string path) =>
        Photo.Of(File.ReadAllBytes(path)).IsFailure(out var error, out var photo)
            ? throw new InvalidOperationException($"{path} is no photo: {error}")
            : photo;
}
