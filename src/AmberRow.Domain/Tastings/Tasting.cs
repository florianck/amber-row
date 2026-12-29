namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class Tasting
{
    public const int TitleMaximumLength = 80;
    public const int ThreadMaximumLength = 500;
    public const int MinimumTasters = 1;
    public const int MaximumTasters = 20;
    public const int MinimumDrams = 2;
    public const int MaximumDrams = 6;
    private readonly List<Dram> drams = [];

    private Tasting(TastingId id, CabinetId cabinet, string title)
    {
        Id = id;
        Cabinet = cabinet;
        Title = title;
    }

    public TastingId Id { get; private set; }

    public CabinetId Cabinet { get; private set; }

    public string Title { get; private set; }

    public string? Thread { get; private set; }

    public int Tasters { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyList<Dram> Drams => [.. drams.OrderBy(dram => dram.Position)];

    public static Result OpenedByAMember(bool isMember) =>
        isMember ? Result.Success : TastingsErrors.NotFound;

    public static Result CanBeSetFor(int tasters, int dramCount)
    {
        var refusedTasters = tasters is < MinimumTasters or > MaximumTasters
            ? TastingsErrors.TastersOutOfRange
            : null;
        var refusedCount = dramCount is < MinimumDrams or > MaximumDrams
            ? TastingsErrors.BottleCountOutOfRange
            : null;
        return (refusedTasters ?? refusedCount) is { } refused ? refused : Result.Success;
    }

    public static Result<Tasting> ByHand(
        CabinetId cabinet,
        bool byAMember,
        string title,
        int tasters,
        IReadOnlyList<BottleOnOffer> bottles,
        DateTimeOffset now
    )
    {
        if (OpenedByAMember(byAMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        if (!IsFilledUpTo(title, TitleMaximumLength))
        {
            return TastingsErrors.TitleInvalid;
        }

        if (CanBeSetFor(tasters, bottles.Count).IsFailure(out var wrongSize))
        {
            return wrongSize;
        }

        if (bottles.DistinctBy(bottle => bottle.Id).Count() != bottles.Count)
        {
            return TastingsErrors.BottleRepeated;
        }

        var planned = bottles.Select(bottle => new PlannedDram(bottle)
        {
            Story = bottle.Description,
            Nose = bottle.Nose,
            Palate = bottle.Palate,
            Finish = bottle.Finish,
        });
        return bottles.All(bottle => bottle.Cabinet == cabinet && bottle.MayBeChosenByHand)
            ? Planned(cabinet, title, thread: null, tasters, planned, now)
            : TastingsErrors.BottleNotSuitable;
    }

    public static Result<Tasting> Suggested(
        CabinetId cabinet,
        int tasters,
        int count,
        IReadOnlyList<BottleOnOffer> offered,
        TastingSuggestion suggestion,
        DateTimeOffset now
    )
    {
        if (CanBeSetFor(tasters, count).IsFailure(out var wrongSize))
        {
            return wrongSize;
        }

        var suitable = offered
            .Where(bottle => bottle.Cabinet == cabinet && bottle.IsSuitableForASuggestion)
            .ToDictionary(bottle => bottle.Id);
        var chosen = new Dictionary<BottleId, PlannedDram>();
        foreach (var dram in suggestion.Drams)
        {
            if (
                dram.Bottle is not { } id
                || !suitable.TryGetValue(id, out var bottle)
                || !IsUsable(dram)
                || !chosen.TryAdd(id, Planned(bottle, dram))
            )
            {
                return TastingsErrors.SuggestionFailed;
            }
        }

        return
            chosen.Count != count
            || !IsFilledUpTo(suggestion.Title, TitleMaximumLength)
            || suggestion.Thread.Trim().Length > ThreadMaximumLength
            ? TastingsErrors.SuggestionFailed
            : Planned(
                cabinet,
                suggestion.Title,
                Trimmed(suggestion.Thread),
                tasters,
                chosen.Values,
                now
            );
    }

    private static Tasting Planned(
        CabinetId cabinet,
        string title,
        string? thread,
        int tasters,
        IEnumerable<PlannedDram> planned,
        DateTimeOffset now
    )
    {
        var tasting = new Tasting(TastingId.NewRandom(), cabinet, title.Trim())
        {
            Thread = thread,
            Tasters = tasters,
            CreatedAt = now,
        };
        tasting.drams.AddRange(TastingOrder.Sorted(planned).Select(Dram.Of));
        return tasting;
    }

    private static PlannedDram Planned(BottleOnOffer bottle, SuggestedDram dram) =>
        new(bottle)
        {
            Smoke = dram.Smoke,
            Richness = dram.Richness,
            Story = dram.Story.Trim(),
            Nose = dram.Nose.Trim(),
            Palate = dram.Palate.Trim(),
            Finish = dram.Finish.Trim(),
        };

    private static bool IsUsable(SuggestedDram dram) =>
        Enum.IsDefined(dram.Smoke)
        && Enum.IsDefined(dram.Richness)
        && IsFilledUpTo(dram.Story, Dram.StoryMaximumLength)
        && new[] { dram.Nose, dram.Palate, dram.Finish }.All(note =>
            IsFilledUpTo(note, Dram.NoteMaximumLength)
        );

    private static bool IsFilledUpTo(string text, int maximumLength) =>
        Trimmed(text) is { } filled && filled.Length <= maximumLength;

    private static string? Trimmed(string text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
