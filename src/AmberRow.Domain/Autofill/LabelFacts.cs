namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Bottles;

public sealed record LabelFacts(string Name)
{
    public decimal? AlcoholByVolume { get; init; }

    public string? Producer { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public Result<LabelFacts> AsSaved()
    {
        var saved = this with
        {
            Name = Name.Trim(),
            Producer = Trimmed(Producer),
            Style = Trimmed(Style),
            Region = Trimmed(Region),
            Country = Trimmed(Country),
        };
        if (saved.Name.Length is 0 or > Bottle.NameMaximumLength)
        {
            return AutofillErrors.NameInvalid;
        }

        var country = saved.Country is null ? null : CountryCodes.Assigned(saved.Country);
        return
            saved.Producer?.Length > Bottle.ProducerMaximumLength
            || saved.Style?.Length > Bottle.StyleMaximumLength
            || saved.Region?.Length > Bottle.RegionMaximumLength
            || (country is null) != (saved.Country is null)
            || AgeInYears is < 1 or > Bottle.MaximumAgeInYears
            || AlcoholByVolume is < 0 or > Bottle.MaximumAlcoholByVolume
            || AlcoholByVolume * 10 % 1 is not (null or 0)
            ? AutofillErrors.ValueInvalid
            : saved with
            {
                Country = country,
            };
    }

    private static string? Trimmed(string? typed) =>
        string.IsNullOrWhiteSpace(typed) ? null : typed.Trim();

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
