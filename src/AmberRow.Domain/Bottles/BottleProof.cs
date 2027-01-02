namespace AmberRow.Domain.Bottles;

public sealed record BottleProof(ProvableField Field, Proof Proof, bool NoAgeStatement);
