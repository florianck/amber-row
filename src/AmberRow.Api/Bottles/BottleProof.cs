namespace AmberRow.Api.Bottles;

using AmberRow.Domain;
using DomainProof = AmberRow.Domain.Bottles.BottleProof;

internal sealed record BottleProof(
    ProvableField Field,
    ProofKind Kind,
    bool NoAgeStatement,
    ProofEvidence[] Evidence,
    DateOnly? ReadOn
)
{
    public static BottleProof From(DomainProof entry) =>
        new(
            entry.Field,
            entry.Proof.Kind,
            entry.NoAgeStatement,
            entry.Proof.LabelQuote is { } words
                ? [new(words, Url: null)]
                :
                [
                    .. entry.Proof.Evidence.Select(evidence => new ProofEvidence(
                        evidence.Quote,
                        evidence.Address
                    )),
                ],
            entry.Proof.ReadOn
        );
}
