namespace AmberRow.Domain.Bottles;

public sealed record BottleDraft
{
    public required string Name { get; init; }

    public string? Producer { get; init; }

    public SpiritCategory? SpiritCategory { get; init; }

    public string? Style { get; init; }

    public string? Country { get; init; }

    public string? Region { get; init; }

    public int? AgeInYears { get; init; }

    public decimal? AlcoholByVolume { get; init; }

    public int? VolumeInMillilitres { get; init; }

    public string? PrivateNote { get; init; }

    public IReadOnlyList<PhotoKey> Photos { get; init; } = [];

    public PhotoKey? MainPhoto { get; init; }

    public int? Stock { get; init; }

    public IReadOnlyList<LanguageTexts> Texts { get; init; } = [];

    /// <summary>Null if the client sent no list of Receipts at all.</summary>
    public OpenedReceipts? Receipts { get; init; }
}
