namespace AmberRow.Domain;

public sealed record Proof
{
    public const int QuoteMaximumLength = 400;
    public const int AddressMaximumLength = 2000;
    public const int EvidenceMaximum = 2;

    private Proof(ProofKind kind)
    {
        Kind = kind;
    }

    public static Proof OwnEntry { get; } = new(ProofKind.OwnEntry);

    public ProofKind Kind { get; }

    public string? LabelQuote { get; private init; }

    public IReadOnlyList<Evidence> Evidence { get; private init; } = [];

    public DateOnly? ReadOn { get; private init; }

    public static Proof Label(string? quote) =>
        new(ProofKind.Label)
        {
            LabelQuote = quote is { Length: > 0 and <= QuoteMaximumLength } ? quote : null,
        };

    /// <returns>Null if the evidence is not what a web Proof may hold.</returns>
    public static Proof? Web(IReadOnlyList<Evidence> evidence, DateOnly readOn) =>
        evidence.Count is > 0 and <= EvidenceMaximum && evidence.All(IsAdmissible)
            ? new(ProofKind.Web) { Evidence = evidence, ReadOn = readOn }
            : null;

    private static bool IsAdmissible(Evidence evidence) =>
        evidence.Quote is { Length: > 0 and <= QuoteMaximumLength }
        && evidence.Address is { Length: <= AddressMaximumLength }
        && Uri.TryCreate(evidence.Address, UriKind.Absolute, out var address)
        && address.Scheme == Uri.UriSchemeHttps;
}
