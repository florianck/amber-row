namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed record BottleOnOffer
{
    public required BottleId Id { get; init; }

    public required CabinetId Cabinet { get; init; }

    public required SpiritCategory SpiritCategory { get; init; }

    public bool IsFinished { get; init; }

    public bool IsOffMenu { get; init; }

    public required string Name { get; init; }

    public string? Producer { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public string? Description { get; init; }

    public string? Nose { get; init; }

    public string? Palate { get; init; }

    public string? Finish { get; init; }

    public bool MayBeChosenByHand => SpiritCategory == SpiritCategory.Whisky && !IsFinished;

    public bool IsSuitableForASuggestion => MayBeChosenByHand && !IsOffMenu;
}
