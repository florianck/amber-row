namespace AmberRow.Domain.Autofill;

public sealed record Proven<T>(T Value, IReadOnlyList<Evidence> Evidence);
