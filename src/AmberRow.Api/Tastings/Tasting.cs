namespace AmberRow.Api.Tastings;

using AmberRow.Api.Photos;
using AmberRow.Application.Tastings;

internal sealed record Tasting
{
    public required Guid Id { get; init; }

    public required Guid CabinetId { get; init; }

    public required string Title { get; init; }

    public required string? Thread { get; init; }

    public required int Tasters { get; init; }

    public required DateTimeOffset CreatedAt { get; init; }

    public required DateTimeOffset? CompletedAt { get; init; }

    public required Guid? FavouriteDramId { get; init; }

    public required Dram[] Drams { get; init; }

    public static Tasting From(TastingDetails tasting, PhotoAddresses photos) =>
        new()
        {
            Id = tasting.Id.Value,
            CabinetId = tasting.Cabinet.Value,
            Title = tasting.Title,
            Thread = tasting.Thread,
            Tasters = tasting.Tasters,
            CreatedAt = tasting.CreatedAt,
            CompletedAt = tasting.CompletedAt,
            FavouriteDramId = tasting.FavouriteDram?.Value,
            Drams = [.. tasting.Drams.Select(dram => Dram.From(dram, photos))],
        };
}
