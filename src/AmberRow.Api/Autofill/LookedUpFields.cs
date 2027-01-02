namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record LookedUpFields
{
    public required LookedUpText? Producer { get; init; }

    public required LookedUpText? Country { get; init; }

    public required LookedUpText? Region { get; init; }

    public required LookedUpText? Style { get; init; }

    public required LookedUpAge? AgeInYears { get; init; }

    public required LookedUpStrength? AlcoholByVolume { get; init; }

    public required LookedUpText? Description { get; init; }

    public required LookedUpText? Nose { get; init; }

    public required LookedUpText? Palate { get; init; }

    public required LookedUpText? Finish { get; init; }

    public static LookedUpFields From(ProvenValues values) =>
        new()
        {
            Producer = LookedUpText.From(values.Producer),
            Country = LookedUpText.From(values.Country),
            Region = LookedUpText.From(values.Region),
            Style = LookedUpText.From(values.Style),
            AgeInYears = values.AgeInYears is { } age
                ? new(age.Value, FoundEvidence.From(age.Evidence))
                : null,
            AlcoholByVolume = values.AlcoholByVolume is { } strength
                ? new(strength.Value, FoundEvidence.From(strength.Evidence))
                : null,
            Description = LookedUpText.From(values.Description),
            Nose = LookedUpText.From(values.Nose),
            Palate = LookedUpText.From(values.Palate),
            Finish = LookedUpText.From(values.Finish),
        };
}
