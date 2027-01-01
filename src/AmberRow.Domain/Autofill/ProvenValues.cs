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
}
