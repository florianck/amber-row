namespace AmberRow.Api.Autofill;

using AmberRow.Domain;

internal sealed record FoundEvidence(string Quote, string Url)
{
    public static FoundEvidence[] From(IReadOnlyList<Evidence> evidence) =>
        [.. evidence.Select(one => new FoundEvidence(one.Quote, one.Address))];
}
