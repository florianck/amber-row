namespace AmberRow.Api.Bottles;

using AmberRow.Application.Bottles;

internal sealed record ListedBottle(
    Guid Id,
    string Name,
    SpiritCategory SpiritCategory,
    string? Style,
    int? AgeInYears,
    decimal? AlcoholByVolume,
    bool OffMenu,
    bool Finished,
    bool OnMenu
)
{
    public static ListedBottle From(BottleSummary summary) =>
        new(
            summary.Id.Value,
            summary.Name,
            SpiritCategories.From(summary.SpiritCategory),
            summary.Style,
            summary.AgeInYears,
            summary.AlcoholByVolume,
            summary.OffMenu,
            summary.Finished,
            summary.OnMenu
        );
}
