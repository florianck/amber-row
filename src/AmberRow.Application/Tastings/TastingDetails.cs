namespace AmberRow.Application.Tastings;

using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed record TastingDetails
{
    public required TastingId Id { get; init; }

    public required CabinetId Cabinet { get; init; }

    public required string Title { get; init; }

    public string? Thread { get; init; }

    public required int Tasters { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    public DateTimeOffset? CompletedAt { get; init; }

    public DramId? FavouriteDram { get; init; }

    public required IReadOnlyList<DramDetails> Drams { get; init; }

    internal static TastingDetails Of(Tasting tasting, IReadOnlyList<BottleOnTheShelf> shelf)
    {
        var onTheShelf = shelf.ToDictionary(bottle => bottle.Id);
        return new()
        {
            Id = tasting.Id,
            Cabinet = tasting.Cabinet,
            Title = tasting.Title,
            Thread = tasting.Thread,
            Tasters = tasting.Tasters,
            CreatedAt = tasting.CreatedAt,
            CompletedAt = tasting.CompletedAt,
            FavouriteDram = tasting.Favourite,
            Drams =
            [
                .. tasting.Drams.Select(dram =>
                    DramDetails.Of(
                        dram,
                        dram.Bottle is { } id ? onTheShelf.GetValueOrDefault(id) : null
                    )
                ),
            ],
        };
    }
}
