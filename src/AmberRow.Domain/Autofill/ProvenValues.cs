namespace AmberRow.Domain.Autofill;

public sealed record ProvenValues
{
    public Proven<string>? Producer { get; init; }

    public Proven<string>? Country { get; init; }

    public Proven<string>? Region { get; init; }

    public Proven<string>? Style { get; init; }

    /// <summary>A null value inside says that there is no age statement.</summary>
    public Proven<int?>? AgeInYears { get; init; }

    public Proven<decimal>? AlcoholByVolume { get; init; }

    public Proven<string>? Description { get; init; }

    public Proven<string>? Nose { get; init; }

    public Proven<string>? Palate { get; init; }

    public Proven<string>? Finish { get; init; }

    public bool Has(LookupField field) =>
        field switch
        {
            LookupField.Producer => Producer is not null,
            LookupField.Country => Country is not null,
            LookupField.Region => Region is not null,
            LookupField.Style => Style is not null,
            LookupField.AgeInYears => AgeInYears is not null,
            LookupField.AlcoholByVolume => AlcoholByVolume is not null,
            LookupField.Description => Description is not null,
            LookupField.Nose => Nose is not null,
            LookupField.Palate => Palate is not null,
            LookupField.Finish => Finish is not null,
            _ => false,
        };

    public ProvenValues CompletedBy(ProvenValues later) =>
        new()
        {
            Producer = Producer ?? later.Producer,
            Country = Country ?? later.Country,
            Region = Region ?? later.Region,
            Style = Style ?? later.Style,
            AgeInYears = AgeInYears ?? later.AgeInYears,
            AlcoholByVolume = AlcoholByVolume ?? later.AlcoholByVolume,
            Description = Description ?? later.Description,
            Nose = Nose ?? later.Nose,
            Palate = Palate ?? later.Palate,
            Finish = Finish ?? later.Finish,
        };
}
