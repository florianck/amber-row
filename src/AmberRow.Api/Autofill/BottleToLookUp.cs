namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record BottleToLookUp(
    string Name,
    decimal? AlcoholByVolume = null,
    string? Producer = null,
    string? Style = null,
    string? Country = null,
    string? Region = null,
    int? AgeInYears = null
)
{
    public LabelFacts Facts() =>
        // System.Text.Json leaves a property the body lacks null, whatever its declared type.
        new(Name ?? "")
        {
            AlcoholByVolume = AlcoholByVolume,
            Producer = Producer,
            Style = Style,
            Country = Country,
            Region = Region,
            AgeInYears = AgeInYears,
        };
}
