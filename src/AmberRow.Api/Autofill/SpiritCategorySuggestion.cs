namespace AmberRow.Api.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

internal sealed record SpiritCategorySuggestion(
    SpiritCategory Value,
    FieldSource Source,
    string? Quote
);
