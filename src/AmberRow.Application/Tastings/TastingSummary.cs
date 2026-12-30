namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Tastings;

public sealed record TastingSummary
{
    public required TastingId Id { get; init; }

    public required string Title { get; init; }

    public required int Tasters { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    public DateTimeOffset? CompletedAt { get; init; }

    public required IReadOnlyList<DramSummary> Drams { get; init; }

    public string? FavouriteName { get; init; }

    internal static TastingSummary Of(
        Tasting tasting,
        IReadOnlyDictionary<BottleId, BottleOnTheShelf> shelf
    ) =>
        new()
        {
            Id = tasting.Id,
            Title = tasting.Title,
            Tasters = tasting.Tasters,
            CreatedAt = tasting.CreatedAt,
            CompletedAt = tasting.CompletedAt,
            FavouriteName = tasting
                .Drams.FirstOrDefault(dram => dram.Id == tasting.Favourite)
                ?.Name,
            Drams =
            [
                .. tasting.Drams.Select(dram => new DramSummary(
                    dram.Name,
                    dram.Bottle is { } id ? shelf.GetValueOrDefault(id)?.MainPhoto : null
                )),
            ],
        };
}
