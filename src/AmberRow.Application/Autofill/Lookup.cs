namespace AmberRow.Application.Autofill;

using AmberRow.Domain.Autofill;

public sealed record Lookup(bool Found, ProvenValues Values);
