namespace AmberRow.Domain.Tastings;

/// <summary>The Bottles one Tasting Suggestion is chosen from, few enough to bound its cost.</summary>
public static class SuggestionOffer
{
    private const int MaximumBottles = 40;

    // A Bottle with tasting texts goes into the draw more often, so Claude has something true to say.
    private const int TicketsWithTexts = 3;

    /// <summary>
    /// Regions take turns, so a large collection of one does not crowd out the others.
    /// Within a region the shuffle decides, so no Bottle is left out for good.
    /// </summary>
    public static IReadOnlyList<BottleOnOffer> Draw(
        IReadOnlyList<BottleOnOffer> bottles,
        Action<Span<BottleOnOffer>> shuffle
    )
    {
        BottleOnOffer[] tickets =
        [
            .. bottles
                .Where(bottle => bottle.IsSuitableForASuggestion)
                .SelectMany(bottle =>
                    Enumerable.Repeat(bottle, HasTexts(bottle) ? TicketsWithTexts : 1)
                ),
        ];
        shuffle(tickets);

        return
        [
            .. tickets
                .Distinct()
                .GroupBy(
                    bottle => $"{bottle.Country}/{bottle.Region}",
                    StringComparer.OrdinalIgnoreCase
                )
                .SelectMany(region => region.Select((bottle, turn) => (Bottle: bottle, Turn: turn)))
                .OrderBy(entry => entry.Turn)
                .Take(MaximumBottles)
                .Select(entry => entry.Bottle),
        ];
    }

    private static bool HasTexts(BottleOnOffer bottle) =>
        !string.IsNullOrWhiteSpace(bottle.Description)
        || !string.IsNullOrWhiteSpace(bottle.Nose)
        || !string.IsNullOrWhiteSpace(bottle.Palate)
        || !string.IsNullOrWhiteSpace(bottle.Finish);
}
