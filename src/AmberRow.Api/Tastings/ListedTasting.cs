namespace AmberRow.Api.Tastings;

using AmberRow.Api.Photos;
using AmberRow.Application.Tastings;

internal sealed record ListedTasting(
    Guid Id,
    string Title,
    int Tasters,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt,
    ListedDram[] Drams,
    string? FavouriteName
)
{
    public static ListedTasting From(TastingSummary summary, PhotoAddresses photos) =>
        new(
            summary.Id.Value,
            summary.Title,
            summary.Tasters,
            summary.CreatedAt,
            summary.CompletedAt,
            [.. summary.Drams.Select(dram => new ListedDram(dram.Name, photos.Of(dram.MainPhoto)))],
            summary.FavouriteName
        );
}
