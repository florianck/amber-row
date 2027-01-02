namespace AmberRow.Domain;

/// <summary>A null value says that an age has no age statement.</summary>
public sealed record ProvenValue(ProvableField Field, string? Value, Proof Proof);
