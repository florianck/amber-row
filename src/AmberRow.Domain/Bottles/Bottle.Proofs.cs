namespace AmberRow.Domain.Bottles;

using System.Globalization;

public sealed partial class Bottle
{
    private readonly List<ProofLine> proofLines = [];

    public IReadOnlyList<ProofLine> ProofLines => proofLines;

    public IReadOnlyList<BottleProof> Proofs =>
        [
            .. proofLines
                .GroupBy(line => line.Field)
                .OrderBy(lines => lines.Key)
                .Select(lines => new BottleProof(
                    lines.Key,
                    ProofLine.Read([.. lines]),
                    NoAgeStatement: lines.Key == ProvableField.AgeInYears && AgeInYears is null
                )),
        ];

    private Dictionary<ProvableField, string?> ProvableValues() =>
        Enum.GetValues<ProvableField>().ToDictionary(field => field, ValueOf);

    private void Prove(Dictionary<ProvableField, string?>? before, OpenedReceipts? receipts)
    {
        var typedByTheOwner = receipts is { SomeUnreadable: false };
        foreach (var field in Enum.GetValues<ProvableField>())
        {
            var value = ValueOf(field);
            var proven = receipts
                ?.Proven.Where(candidate => candidate.Field == field && Proves(candidate, value))
                .MinBy(candidate => candidate.Proof.Kind)
                ?.Proof;
            if (proven is null && before is not null && before[field] == value)
            {
                continue;
            }

            Store(field, proven ?? (value is not null && typedByTheOwner ? Proof.OwnEntry : null));
        }
    }

    private void Store(ProvableField field, Proof? proof)
    {
        List<ProofLine> lines = proof is null ? [] : [.. ProofLine.Of(field, proof)];
        proofLines.RemoveAll(stored =>
            stored.Field == field && lines.TrueForAll(line => line.Number != stored.Number)
        );
        foreach (var line in lines)
        {
            if (
                proofLines.Find(stored => stored.Field == field && stored.Number == line.Number) is
                { } stored
            )
            {
                stored.Replace(line);
            }
            else
            {
                proofLines.Add(line);
            }
        }
    }

    private static bool Proves(ProvenValue candidate, string? value) =>
        candidate.Value is null
            ? candidate.Field == ProvableField.AgeInYears && value is null
            : value is not null && AsSaved(candidate.Field, candidate.Value) == value;

    private string? ValueOf(ProvableField field) =>
        field switch
        {
            ProvableField.Name => Name,
            ProvableField.Producer => Producer,
            ProvableField.SpiritCategory => SpiritCategory.ToString(),
            ProvableField.Style => Style,
            ProvableField.Country => Country?.Value,
            ProvableField.Region => Region,
            ProvableField.AgeInYears => Written(AgeInYears),
            ProvableField.AlcoholByVolume => Written(AlcoholByVolume),
            ProvableField.VolumeInMillilitres => Written(VolumeInMillilitres),
            ProvableField.Description => TextsIn(SourceLanguage).Description,
            ProvableField.Nose => TextsIn(SourceLanguage).Nose,
            ProvableField.Palate => TextsIn(SourceLanguage).Palate,
            ProvableField.Finish => TextsIn(SourceLanguage).Finish,
            _ => null,
        };

    private static string? AsSaved(ProvableField field, string proven) =>
        field switch
        {
            ProvableField.SpiritCategory => Enum.TryParse<SpiritCategory>(
                proven,
                ignoreCase: true,
                out var category
            )
                ? category.ToString()
                : null,
            ProvableField.Country => CountryCode
                .Create(proven.Trim())
                .Match<string?>(code => code.Value, _ => null),
            ProvableField.AgeInYears
            or ProvableField.AlcoholByVolume
            or ProvableField.VolumeInMillilitres => decimal.TryParse(
                proven,
                NumberStyles.Number,
                CultureInfo.InvariantCulture,
                out var number
            )
                ? Written(number)
                : null,
            ProvableField.Name
            or ProvableField.Producer
            or ProvableField.Style
            or ProvableField.Region
            or ProvableField.Description
            or ProvableField.Nose
            or ProvableField.Palate
            or ProvableField.Finish => Typed.Text(proven),
            _ => null,
        };

    // G29 writes 46.0 and 46 alike.
    private static string? Written(decimal? number) =>
        number?.ToString("G29", CultureInfo.InvariantCulture);
}
