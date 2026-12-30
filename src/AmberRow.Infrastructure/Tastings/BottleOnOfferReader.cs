namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Application.Tastings;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class BottleOnOfferReader(AmberRowDbContext db) : IBottleOnOfferReader
{
    private const string SelectOffers = """
        SELECT b.id, b.cabinet_id, b.spirit_category, b.is_finished, b.is_off_menu, b.name,
               b.producer, b.style, b.country, b.region, b.age_in_years, b.alcohol_by_volume,
               t.description, t.nose, t.palate, t.finish
        FROM bottles b
        LEFT JOIN bottle_texts t ON t.bottle_id = b.id AND t.language = b.source_language
        """;

    public Task<IReadOnlyList<BottleOnOffer>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) => Offers($"{SelectOffers} WHERE b.cabinet_id = {{0}}", cabinet.Value, cancellationToken);

    public Task<IReadOnlyList<BottleOnOffer>> KeptUntilSaved(
        IReadOnlyCollection<BottleId> bottles,
        CancellationToken cancellationToken
    ) =>
        // Holds off only a delete, until the caller's transaction ends.
        Offers(
            $"{SelectOffers} WHERE b.id = ANY({{0}}) FOR KEY SHARE OF b",
            Values(bottles),
            cancellationToken
        );

    public async Task<IReadOnlyList<BottleOnTheShelf>> StillIn(
        CabinetId cabinet,
        IReadOnlyCollection<BottleId> bottles,
        CancellationToken cancellationToken
    )
    {
        var ids = Values(bottles);
        var rows = await db
            .Database.SqlQuery<ShelfRow>(
                $"SELECT id, is_finished, photo_key FROM bottles WHERE cabinet_id = {cabinet.Value} AND id = ANY({ids})"
            )
            .ToListAsync(cancellationToken);
        return [.. rows.Select(row => row.ToBottle())];
    }

    private async Task<IReadOnlyList<BottleOnOffer>> Offers(
        string sql,
        object parameter,
        CancellationToken cancellationToken
    )
    {
        var rows = await db
            .Database.SqlQueryRaw<OfferRow>(sql, parameter)
            .ToListAsync(cancellationToken);
        return [.. rows.Select(row => row.ToOffer())];
    }

    private static Guid[] Values(IReadOnlyCollection<BottleId> bottles) =>
        [.. bottles.Select(bottle => bottle.Value)];

    private sealed record ShelfRow(Guid Id, bool IsFinished, string? PhotoKey)
    {
        public BottleOnTheShelf ToBottle() =>
            new(new BottleId(Id), IsFinished, PhotoKey is null ? null : Stored(PhotoKey));

        private static PhotoKey Stored(string key) =>
            Domain
                .PhotoKey.Parse(key)
                .Match(
                    parsed => parsed,
                    invalid =>
                        throw new InvalidOperationException(
                            $"A stored Bottle breaks the rule {invalid.Code}."
                        )
                );
    }

    private sealed record OfferRow(
        Guid Id,
        Guid CabinetId,
        string SpiritCategory,
        bool IsFinished,
        bool IsOffMenu,
        string Name,
        string? Producer,
        string? Style,
        string? Country,
        string? Region,
        int? AgeInYears,
        decimal? AlcoholByVolume,
        string? Description,
        string? Nose,
        string? Palate,
        string? Finish
    )
    {
        public BottleOnOffer ToOffer() =>
            new()
            {
                Id = new BottleId(Id),
                Cabinet = new CabinetId(CabinetId),
                SpiritCategory = Enum.Parse<SpiritCategory>(SpiritCategory),
                IsFinished = IsFinished,
                IsOffMenu = IsOffMenu,
                Name = Name,
                Producer = Producer,
                Style = Style,
                Country = Country,
                Region = Region,
                AgeInYears = AgeInYears,
                AlcoholByVolume = AlcoholByVolume,
                Description = Description,
                Nose = Nose,
                Palate = Palate,
                Finish = Finish,
            };
    }
}
