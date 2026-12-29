namespace AmberRow.Application.Tests.Testing;

using AmberRow.Domain.Tastings;

public sealed record TastingQuestion(IReadOnlyList<BottleOnOffer> Offered, int Count, string? Wish);
