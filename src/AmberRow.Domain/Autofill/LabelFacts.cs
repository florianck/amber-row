namespace AmberRow.Domain.Autofill;

public sealed record LabelFacts(string Name)
{
    public decimal? AlcoholByVolume { get; init; }

    public string? Producer { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public IReadOnlyList<LookupField> OpenFields =>
        [.. Enum.GetValues<LookupField>().Where(open => !Settles(open))];

    private bool Settles(LookupField field) =>
        field switch
        {
            LookupField.Producer => !string.IsNullOrWhiteSpace(Producer),
            LookupField.Country => !string.IsNullOrWhiteSpace(Country),
            LookupField.Region => !string.IsNullOrWhiteSpace(Region),
            LookupField.Style => !string.IsNullOrWhiteSpace(Style),
            LookupField.AgeInYears => AgeInYears is not null,
            LookupField.AlcoholByVolume => AlcoholByVolume is not null,
            LookupField.Description
            or LookupField.Nose
            or LookupField.Palate
            or LookupField.Finish => false,
            _ => false,
        };
}
