namespace AmberRow.Domain.Autofill;

public sealed record LabelReading
{
    public static LabelReading NothingRecognised => new() { Recognised = false };

    public required bool Recognised { get; init; }

    public Suggested<string>? Name { get; init; }

    public Suggested<string>? Producer { get; init; }

    public Suggested<SuggestedSpiritCategory>? SpiritCategory { get; init; }

    public Suggested<string>? Style { get; init; }

    public Suggested<string>? Country { get; init; }

    public Suggested<string>? Region { get; init; }

    public Suggested<int>? AgeInYears { get; init; }

    public Suggested<decimal>? AlcoholByVolume { get; init; }

    public Suggested<int>? VolumeInMillilitres { get; init; }

    public Suggested<string>? Description { get; init; }

    public Suggested<string>? Nose { get; init; }

    public Suggested<string>? Palate { get; init; }

    public Suggested<string>? Finish { get; init; }
}
