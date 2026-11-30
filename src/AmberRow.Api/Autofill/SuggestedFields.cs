namespace AmberRow.Api.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record SuggestedFields
{
    public required TextSuggestion? Name { get; init; }

    public required TextSuggestion? Producer { get; init; }

    public required SpiritCategorySuggestion? SpiritCategory { get; init; }

    public required TextSuggestion? Style { get; init; }

    public required TextSuggestion? Country { get; init; }

    public required TextSuggestion? Region { get; init; }

    public required NumberSuggestion? AgeInYears { get; init; }

    public required NumberSuggestion? AlcoholByVolume { get; init; }

    public required NumberSuggestion? VolumeInMillilitres { get; init; }

    public required TextSuggestion? Description { get; init; }

    public required TextSuggestion? Nose { get; init; }

    public required TextSuggestion? Palate { get; init; }

    public required TextSuggestion? Finish { get; init; }

    public static SuggestedFields From(LabelReading reading) =>
        new()
        {
            Name = Suggestions.Text(reading.Name),
            Producer = Suggestions.Text(reading.Producer),
            SpiritCategory = Suggestions.Category(reading.SpiritCategory),
            Style = Suggestions.Text(reading.Style),
            Country = Suggestions.Text(reading.Country),
            Region = Suggestions.Text(reading.Region),
            AgeInYears = Suggestions.Number(reading.AgeInYears),
            AlcoholByVolume = Suggestions.Number(reading.AlcoholByVolume),
            VolumeInMillilitres = Suggestions.Number(reading.VolumeInMillilitres),
            Description = Suggestions.Text(reading.Description),
            Nose = Suggestions.Text(reading.Nose),
            Palate = Suggestions.Text(reading.Palate),
            Finish = Suggestions.Text(reading.Finish),
        };
}
