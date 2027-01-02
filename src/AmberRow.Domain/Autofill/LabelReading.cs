namespace AmberRow.Domain.Autofill;

using System.Globalization;

public sealed record LabelReading
{
    public static LabelReading NothingRecognised => new() { Recognised = false };

    public required bool Recognised { get; init; }

    public Suggested<string>? Name { get; init; }

    public Suggested<string>? Producer { get; init; }

    public Suggested<SpiritCategory>? SpiritCategory { get; init; }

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

    public IReadOnlyList<ProvenValue> ProvenByTheLabel() =>
        [
            .. new[]
            {
                Read(ProvableField.Name, Name, value => value),
                Read(ProvableField.Producer, Producer, value => value),
                Read(ProvableField.SpiritCategory, SpiritCategory, value => value.ToString()),
                Read(ProvableField.Style, Style, value => value),
                Read(ProvableField.Country, Country, value => value),
                Read(ProvableField.Region, Region, value => value),
                Read(ProvableField.AgeInYears, AgeInYears, Written),
                Read(ProvableField.AlcoholByVolume, AlcoholByVolume, Written),
                Read(ProvableField.VolumeInMillilitres, VolumeInMillilitres, Written),
                Read(ProvableField.Description, Description, value => value),
                Read(ProvableField.Nose, Nose, value => value),
                Read(ProvableField.Palate, Palate, value => value),
                Read(ProvableField.Finish, Finish, value => value),
            }.OfType<ProvenValue>(),
        ];

    private static ProvenValue? Read<T>(
        ProvableField field,
        Suggested<T>? suggested,
        Func<T, string> written
    )
        where T : notnull =>
        suggested is { Source: FieldSource.Label }
            ? new(field, written(suggested.Value), Proof.Label(suggested.Quote))
            : null;

    private static string Written<T>(T number)
        where T : IFormattable => number.ToString(format: null, CultureInfo.InvariantCulture);
}
