namespace AmberRow.Infrastructure;

using System.Security.Cryptography;
using System.Text.Encodings.Web;
using System.Text.Json;
using AmberRow.Application;
using AmberRow.Domain;
using Microsoft.AspNetCore.DataProtection;

internal sealed class DataProtectedReceipts(IDataProtectionProvider provider) : IReceipts
{
    // Unescaped, so that quotes in other scripts do not grow past the size a Receipt may have.
    private static readonly JsonSerializerOptions Format = new(JsonSerializerDefaults.Web)
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly IDataProtector protector = provider.CreateProtector("AmberRow.Proofs.v1");

    public string Issue(IReadOnlyList<ProvenValue> proven) =>
        protector.Protect(
            JsonSerializer.Serialize(
                proven.Select(value => new Signed(
                    value.Field,
                    value.Value,
                    value.Proof.Kind,
                    value.Proof.LabelQuote,
                    value.Proof.Evidence,
                    value.Proof.ReadOn
                )),
                Format
            )
        );

    public IReadOnlyList<ProvenValue>? Open(string receipt)
    {
        if (string.IsNullOrEmpty(receipt))
        {
            return null;
        }

        try
        {
            var signed = JsonSerializer.Deserialize<Signed[]>(protector.Unprotect(receipt), Format);
            var opened = new List<ProvenValue>();
            foreach (var value in signed ?? [])
            {
                var proof = value.Kind switch
                {
                    ProofKind.Label => Proof.Label(value.LabelQuote),
                    ProofKind.Web when value.ReadOn is { } readOn => Proof.Web(
                        value.Evidence,
                        readOn
                    ),
                    ProofKind.Web or ProofKind.OwnEntry => null,
                    _ => null,
                };
                if (proof is null)
                {
                    return null;
                }

                opened.Add(new(value.Field, value.Value, proof));
            }

            return opened;
        }
        catch (Exception unreadable) when (unreadable is CryptographicException or JsonException)
        {
            return null;
        }
    }

    private sealed record Signed(
        ProvableField Field,
        string? Value,
        ProofKind Kind,
        string? LabelQuote,
        IReadOnlyList<Evidence> Evidence,
        DateOnly? ReadOn
    );
}
