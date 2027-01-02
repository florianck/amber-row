namespace AmberRow.Domain.Autofill;

public sealed record ProvenValues
{
    /// <summary>The pages about the Bottle state different strengths, so they show different editions.</summary>
    public bool EditionsDisagree { get; init; }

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

    public static bool DependsOnTheEdition(LookupField field) =>
        field
            is not (
                LookupField.Producer
                or LookupField.Country
                or LookupField.Region
                or LookupField.Style
            );

    public bool IsWorthAskingFor(LookupField field) =>
        !Has(field) && !(EditionsDisagree && DependsOnTheEdition(field));

    public ProvenValues WithoutEditionValues() =>
        new()
        {
            EditionsDisagree = true,
            Producer = Producer,
            Country = Country,
            Region = Region,
            Style = Style,
        };

    public ProvenValues CompletedBy(ProvenValues later)
    {
        var completed = new ProvenValues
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
        return EditionsDisagree || later.EditionsDisagree
            ? completed.WithoutEditionValues()
            : completed;
    }
}
