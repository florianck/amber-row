namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record NumberSuggestion(decimal Value, FieldSource Source, string? Quote);
