namespace AmberRow.Domain.Bottles;

public sealed class ProofLine
{
    private ProofLine(ProvableField field, int number)
    {
        Field = field;
        Number = number;
    }

    public ProvableField Field { get; private set; }

    public int Number { get; private set; }

    public ProofKind Kind { get; private set; }

    public string? Quote { get; private set; }

    public string? Address { get; private set; }

    public DateOnly? ReadOn { get; private set; }

    internal static IEnumerable<ProofLine> Of(ProvableField field, Proof proof) =>
        proof.Kind == ProofKind.Web
            ? proof.Evidence.Select(
                (evidence, index) =>
                    new ProofLine(field, index + 1)
                    {
                        Kind = proof.Kind,
                        Quote = evidence.Quote,
                        Address = evidence.Address,
                        ReadOn = proof.ReadOn,
                    }
            )
            : [new(field, 1) { Kind = proof.Kind, Quote = proof.LabelQuote }];

    internal static Proof Read(IReadOnlyList<ProofLine> lines) =>
        lines[0].Kind switch
        {
            ProofKind.Label => Proof.Label(lines[0].Quote),
            ProofKind.OwnEntry => Proof.OwnEntry,
            ProofKind.Web => Proof.Web(
                [
                    .. lines
                        .OrderBy(line => line.Number)
                        .Select(line => new Evidence(line.Address ?? "", line.Quote ?? "")),
                ],
                lines[0].ReadOn ?? default
            ) ?? throw Corrupt(),
            _ => throw Corrupt(),
        };

    private static InvalidOperationException Corrupt() =>
        new("A stored Proof breaks the rule of its kind.");

    internal void Replace(ProofLine proven)
    {
        Kind = proven.Kind;
        Quote = proven.Quote;
        Address = proven.Address;
        ReadOn = proven.ReadOn;
    }
}
