namespace AmberRow.Api.Autofill;

/// <summary>A null value says that a source proves there is no age statement.</summary>
internal sealed record LookedUpAge(int? Value, FoundEvidence[] Evidence);
