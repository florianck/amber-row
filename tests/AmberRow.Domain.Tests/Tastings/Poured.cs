namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain.Tastings;

public sealed record Poured(
    Smoke Smoke = Smoke.None,
    double Abv = 43,
    Richness Richness = Richness.Medium,
    int? Age = null
);
