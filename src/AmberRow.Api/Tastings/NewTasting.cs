namespace AmberRow.Api.Tastings;

using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using AmberRow.Application.Tastings;
using AmberRow.Domain.Bottles;
using DomainTasting = AmberRow.Domain.Tastings.Tasting;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record NewTasting
{
    [MaxLength(DomainTasting.TitleMaximumLength)]
    public string? Title { get; init; }

    public int? Tasters { get; init; }

    public IReadOnlyList<Guid>? BottleIds { get; init; }

    public TastingByHand ToDomain() =>
        new(Title ?? "", Tasters ?? 0, [.. (BottleIds ?? []).Select(id => new BottleId(id))]);
}
