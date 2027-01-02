namespace AmberRow.Domain;

public sealed record OpenedReceipts(IReadOnlyList<ProvenValue> Proven, bool SomeUnreadable);
