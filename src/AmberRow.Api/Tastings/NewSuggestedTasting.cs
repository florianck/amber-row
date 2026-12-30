namespace AmberRow.Api.Tastings;

using System.Text.Json.Serialization;
using AmberRow.Application.Tastings;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewSuggestedTasting
{
    public int? BottleCount { get; init; }

    public int? Tasters { get; init; }

    public string? Wish { get; init; }

    public TastingRequest ToDomain() => new(BottleCount ?? 0, Tasters ?? 0, Wish);
}
