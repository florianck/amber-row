namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record LookedUpText(string Value, FoundEvidence[] Evidence)
{
    public static LookedUpText? From(Proven<string>? proven) =>
        proven is null ? null : new(proven.Value, FoundEvidence.From(proven.Evidence));
}
