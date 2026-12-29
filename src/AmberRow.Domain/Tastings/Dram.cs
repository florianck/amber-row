namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;

public sealed class Dram
{
    public const int StoryMaximumLength = 2000;
    public const int NoteMaximumLength = 500;

    private Dram(DramId id, string name)
    {
        Id = id;
        Name = name;
    }

    public DramId Id { get; private set; }

    public int Position { get; private set; }

    public BottleId? Bottle { get; private set; }

    public string Name { get; private set; }

    public string? Producer { get; private set; }

    public string? Style { get; private set; }

    public string? Country { get; private set; }

    public string? Region { get; private set; }

    public int? AgeInYears { get; private set; }

    public decimal? AlcoholByVolume { get; private set; }

    public Smoke? Smoke { get; private set; }

    public Richness? Richness { get; private set; }

    public string? Story { get; private set; }

    public string? Nose { get; private set; }

    public string? Palate { get; private set; }

    public string? Finish { get; private set; }

    internal void Unlink() => Bottle = null;

    internal void MoveTo(int position) => Position = position;

    internal static Dram Of(PlannedDram planned, int position) =>
        new(DramId.NewRandom(), planned.Bottle.Name)
        {
            Position = position,
            Bottle = planned.Bottle.Id,
            Producer = planned.Bottle.Producer,
            Style = planned.Bottle.Style,
            Country = planned.Bottle.Country,
            Region = planned.Bottle.Region,
            AgeInYears = planned.Bottle.AgeInYears,
            AlcoholByVolume = planned.Bottle.AlcoholByVolume,
            Smoke = planned.Smoke,
            Richness = planned.Richness,
            Story = planned.Story,
            Nose = planned.Nose,
            Palate = planned.Palate,
            Finish = planned.Finish,
        };
}
