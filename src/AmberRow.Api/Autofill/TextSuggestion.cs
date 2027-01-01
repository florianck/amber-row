namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record TextSuggestion(string Value, FieldSource Source, string? Quote);
