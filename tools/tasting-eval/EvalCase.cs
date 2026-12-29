namespace AmberRow.TastingEval;

using System.Text.Json;
using System.Text.Json.Serialization;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

internal sealed record EvalCase(
    string Name,
    int Count,
    string? Wish,
    IReadOnlyList<BottleOnOffer> Offered,
    IReadOnlyDictionary<BottleId, Smoke> UndisputedSmoke
)
{
    private static readonly JsonSerializerOptions Format = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    };

    public static IReadOnlyList<EvalCase> In(DirectoryInfo folder) =>
        [
            .. folder
                .EnumerateFiles("*.json")
                .OrderBy(file => file.Name, StringComparer.Ordinal)
                .Select(Of),
        ];

    private static EvalCase Of(FileInfo file)
    {
        var written = JsonSerializer.Deserialize<Written>(File.ReadAllText(file.FullName), Format)
            ?? throw new InvalidOperationException($"{file.Name} holds no case.");
        var cabinet = CabinetId.NewRandom();
        var bottles = written
            .Bottles.Select(bottle =>
                (
                    Offered: new BottleOnOffer
                    {
                        Id = BottleId.NewRandom(),
                        Cabinet = cabinet,
                        SpiritCategory = SpiritCategory.Whisky,
                        Name = bottle.Name,
                        Producer = bottle.Producer,
                        Style = bottle.Style,
                        Country = bottle.Country,
                        Region = bottle.Region,
                        AgeInYears = bottle.AgeInYears,
                        AlcoholByVolume = bottle.AlcoholByVolume,
                        Description = bottle.Description,
                        Nose = bottle.Nose,
                        Palate = bottle.Palate,
                        Finish = bottle.Finish,
                    },
                    bottle.Smoke
                )
            )
            .ToList();
        return new EvalCase(
            Path.GetFileNameWithoutExtension(file.Name),
            written.Count,
            written.Wish,
            [.. bottles.Select(bottle => bottle.Offered)],
            UndisputedSmokeOf(bottles)
        );
    }

    private static Dictionary<BottleId, Smoke> UndisputedSmokeOf(
        IEnumerable<(BottleOnOffer Offered, Smoke? Smoke)> bottles
    )
    {
        var undisputed = new Dictionary<BottleId, Smoke>();
        foreach (var (offered, known) in bottles)
        {
            if (known is { } smoke)
            {
                undisputed.Add(offered.Id, smoke);
            }
        }

        return undisputed;
    }

    private sealed record Written(int Count, string? Wish, IReadOnlyList<WrittenBottle> Bottles);

    private sealed record WrittenBottle(
        string Name,
        Smoke? Smoke,
        string? Producer,
        string? Style,
        string? Country,
        string? Region,
        int? AgeInYears,
        decimal? AlcoholByVolume,
        string? Description,
        string? Nose,
        string? Palate,
        string? Finish
    );
}
