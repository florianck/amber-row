namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class Tasting
{
    public const int TitleMaximumLength = 80;
    public const int ThreadMaximumLength = 500;
    public const int WishMaximumLength = 200;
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

    public DateTimeOffset? CompletedAt { get; private set; }

    public DramId? Favourite { get; private set; }

    public IReadOnlyList<Dram> Drams => [.. drams.OrderBy(dram => dram.Position)];

    public static Result OpenedByAMember(bool isMember) =>
        isMember ? Result.Success : TastingsErrors.NotFound;

    public static Result CanBeSetFor(int tasters, int dramCount)
    {
        var refusedTasters = tasters is < MinimumTasters or > MaximumTasters
            ? TastingsErrors.TastersOutOfRange
            : null;
        return refusedTasters is { } refused ? refused : CanHold(dramCount);
    }

    public static Result CanBeWished(string? wish) =>
        wish?.Length > WishMaximumLength ? TastingsErrors.WishTooLong : Result.Success;

    public static Result CanBePouredFrom(int suitableBottles, int count) =>
        suitableBottles < count ? TastingsErrors.TooFewBottles : Result.Success;

    public static SuggestionRule? RuleBrokenBy(
        TastingSuggestion suggestion,
        CabinetId cabinet,
        int count,
        IReadOnlyList<BottleOnOffer> offered
    )
    {
        var suitable = Suitable(cabinet, offered);
        var poured = new HashSet<BottleId>();
        foreach (var dram in suggestion.Drams)
        {
            if (dram.Bottle is not { } id || !suitable.ContainsKey(id))
            {
                return SuggestionRule.OnlyOfferedBottles;
            }

            if (!IsUsable(dram))
            {
                return SuggestionRule.EveryDramDescribed;
            }

            if (!poured.Add(id))
            {
                return SuggestionRule.NoBottleTwice;
            }
        }

        return poured.Count != count
            ? SuggestionRule.AsManyDramsAsAsked
            : RuleBrokenByTexts(suggestion);
    }

    private static SuggestionRule? RuleBrokenByTexts(TastingSuggestion suggestion)
    {
        SuggestionRule? brokenByTitle = IsFilledUpTo(suggestion.Title, TitleMaximumLength)
            ? null
            : SuggestionRule.TitleOfAllowedLength;
        SuggestionRule? brokenByThread =
            !IsStorable(suggestion.Thread) || suggestion.Thread.Trim().Length > ThreadMaximumLength
                ? SuggestionRule.ThreadOfAllowedLength
                : null;
        return brokenByTitle ?? brokenByThread;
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

        var planned = bottles.Select(Copied);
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

        if (RuleBrokenBy(suggestion, cabinet, count, offered) is not null)
        {
            return TastingsErrors.SuggestionFailed;
        }

        var suitable = Suitable(cabinet, offered);
        return Planned(
            cabinet,
            suggestion.Title,
            Trimmed(suggestion.Thread),
            tasters,
            suggestion.Drams.Select(dram =>
                Planned(
                    suitable[
                        dram.Bottle
                            ?? throw new InvalidOperationException(
                                "A checked suggestion names the Bottle of every Dram."
                            )
                    ],
                    dram
                )
            ),
            now
        );
    }

    public Result SetLineUp(
        IReadOnlyList<LineUpEntry> entries,
        IReadOnlyList<BottleOnOffer> bottles
    )
    {
        if (CompletedAt is not null)
        {
            return TastingsErrors.AlreadyCompleted;
        }

        if (CanHold(entries.Count).IsFailure(out var wrongSize))
        {
            return wrongSize;
        }

        if (LinedUp(entries, bottles).IsFailure(out var refused, out var after))
        {
            return refused;
        }

        var before = Drams;
        if (after.SequenceEqual(before))
        {
            return Result.Success;
        }

        Thread = null;
        drams.RemoveAll(dram => !after.Contains(dram));
        for (var position = 0; position < after.Count; position++)
        {
            after[position].MoveTo(position);
        }

        drams.AddRange(after.Except(drams));
        return Result.Success;
    }

    public void UnlinkBottlesOtherThan(IReadOnlyList<BottleOnOffer> stillThere)
    {
        var kept = stillThere.Select(bottle => (BottleId?)bottle.Id).ToHashSet();
        foreach (var dram in drams.Where(dram => !kept.Contains(dram.Bottle)))
        {
            dram.Unlink();
        }
    }

    public Result Complete(DramId? favourite, DateTimeOffset now)
    {
        if (favourite is { } chosen && drams.All(dram => dram.Id != chosen))
        {
            return TastingsErrors.FavouriteUnknown;
        }

        CompletedAt ??= now;
        Favourite = favourite ?? Favourite;
        return Result.Success;
    }

    private Result<List<Dram>> LinedUp(
        IReadOnlyList<LineUpEntry> entries,
        IReadOnlyList<BottleOnOffer> bottles
    )
    {
        var kept = drams.ToDictionary(dram => dram.Id);
        var suitable = bottles
            .Where(bottle => bottle.Cabinet == Cabinet && bottle.MayBeChosenByHand)
            .ToDictionary(bottle => bottle.Id);
        var after = new List<Dram>(entries.Count);
        foreach (var entry in entries)
        {
            if (entry.Dram is { } id)
            {
                if (!kept.TryGetValue(id, out var dram))
                {
                    return TastingsErrors.DramGone;
                }

                after.Add(dram);
            }
            else if (entry.Bottle is { } wanted && suitable.TryGetValue(wanted, out var bottle))
            {
                after.Add(Dram.Of(Copied(bottle), after.Count));
            }
            else
            {
                return TastingsErrors.BottleNotSuitable;
            }
        }

        var poured = after.Select(dram => dram.Bottle).OfType<BottleId>().ToArray();
        return after.Distinct().Count() != after.Count || poured.Distinct().Count() != poured.Length
            ? TastingsErrors.BottleRepeated
            : after;
    }

    private static Dictionary<BottleId, BottleOnOffer> Suitable(
        CabinetId cabinet,
        IReadOnlyList<BottleOnOffer> offered
    ) =>
        offered
            .Where(bottle => bottle.Cabinet == cabinet && bottle.IsSuitableForASuggestion)
            .ToDictionary(bottle => bottle.Id);

    public static Result CanHold(int dramCount) =>
        dramCount is < MinimumDrams or > MaximumDrams
            ? TastingsErrors.BottleCountOutOfRange
            : Result.Success;

    private static PlannedDram Copied(BottleOnOffer bottle) =>
        new(bottle)
        {
            Story = bottle.Description,
            Nose = bottle.Nose,
            Palate = bottle.Palate,
            Finish = bottle.Finish,
        };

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
        Trimmed(text) is { } filled && filled.Length <= maximumLength && IsStorable(filled);

    // Postgres stores no NUL character in a text.
    private static bool IsStorable(string text) => !text.Contains('\0', StringComparison.Ordinal);

    private static string? Trimmed(string text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
