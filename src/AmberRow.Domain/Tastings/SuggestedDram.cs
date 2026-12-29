namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;

// Claude can name a ref that stands for none of the offered Bottles; Bottle is then null.
public sealed record SuggestedDram(
    BottleId? Bottle,
    Smoke Smoke,
    Richness Richness,
    string Story,
    string Nose,
    string Palate,
    string Finish
);
