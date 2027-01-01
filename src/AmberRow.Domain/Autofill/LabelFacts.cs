namespace AmberRow.Domain.Autofill;

public sealed record LabelFacts(string Name)
{
    public decimal? AlcoholByVolume { get; init; }

    public string? Producer { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }
}
