namespace AmberRow.Infrastructure.Menus;

using AmberRow.Application.Menus;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

// The Bottles and Cabinets features own these tables; the Menu reads their rows without their aggregates, so it stays free of both.
internal sealed class MenuReader(AmberRowDbContext db) : IMenuReader
{
    public async Task<Menu?> Of(CabinetId cabinet, CancellationToken cancellationToken)
    {
        var name = (
            await db
                .Database.SqlQuery<string>(
                    $"SELECT name AS \"Value\" FROM cabinets WHERE id = {cabinet.Value}"
                )
                .ToListAsync(cancellationToken)
        ).SingleOrDefault();
        if (name is null)
        {
            return null;
        }

        var bottles = await db
            .Database.SqlQuery<MenuBottleRow>(
                $"""
                SELECT id, name, producer, spirit_category, style, country, region, age_in_years,
                       alcohol_by_volume, volume_in_millilitres, photo_key, source_language
                FROM bottles
                WHERE cabinet_id = {cabinet.Value} AND NOT is_off_menu AND NOT is_finished
                ORDER BY name COLLATE "und-x-icu", id
                """
            )
            .ToListAsync(cancellationToken);
        var texts = (
            await db
                .Database.SqlQuery<MenuTextsRow>(
                    $"""
                    SELECT texts.bottle_id, texts.language, texts.description, texts.nose,
                           texts.palate, texts.finish
                    FROM bottle_texts texts JOIN bottles ON bottles.id = texts.bottle_id
                    WHERE bottles.cabinet_id = {cabinet.Value}
                    """
                )
                .ToListAsync(cancellationToken)
        ).ToLookup(row => row.BottleId);

        return new Menu(
            name,
            [
                .. bottles
                    .Select(bottle => bottle.ToMenuBottle([.. texts[bottle.Id]]))
                    .GroupBy(bottle => bottle.SpiritCategory)
                    .OrderBy(section => section.Key)
                    .Select(section => new MenuSection(section.Key, [.. section])),
            ]
        );
    }

    public async Task<bool> IsOwnedBy(
        CabinetId cabinet,
        OwnerId owner,
        CancellationToken cancellationToken
    ) =>
        await db
            .Database.SqlQuery<Guid>(
                $"SELECT id AS \"Value\" FROM cabinets WHERE id = {cabinet.Value} AND owner_id = {owner.Value}"
            )
            .AnyAsync(cancellationToken);

    public async Task<CabinetId?> CabinetOf(BottleId bottle, CancellationToken cancellationToken) =>
        (
            await db
                .Database.SqlQuery<Guid>(
                    $"SELECT cabinet_id AS \"Value\" FROM bottles WHERE id = {bottle.Value}"
                )
                .ToListAsync(cancellationToken)
        )
            is [var cabinet]
            ? new CabinetId(cabinet)
            : null;

    private sealed record MenuBottleRow(
        Guid Id,
        string Name,
        string? Producer,
        string SpiritCategory,
        string? Style,
        string? Country,
        string? Region,
        int? AgeInYears,
        decimal? AlcoholByVolume,
        int? VolumeInMillilitres,
        string? PhotoKey,
        string SourceLanguage
    )
    {
        public MenuBottle ToMenuBottle(IReadOnlyCollection<MenuTextsRow> translations)
        {
            var texts = Translations.In(
                translations,
                row => Stored(LanguageTag.Create(row.Language)),
                LanguageTag.SourceLanguage,
                Stored(LanguageTag.Create(SourceLanguage))
            );
            return new MenuBottle
            {
                Id = new BottleId(Id),
                Name = Name,
                Producer = Producer,
                SpiritCategory = Enum.Parse<SpiritCategory>(SpiritCategory),
                Style = Style,
                Country = Country,
                Region = Region,
                AgeInYears = AgeInYears,
                AlcoholByVolume = AlcoholByVolume,
                VolumeInMillilitres = VolumeInMillilitres,
                Photo = PhotoKey is null ? null : Stored(Domain.PhotoKey.Parse(PhotoKey)),
                Description = texts.Description,
                Nose = texts.Nose,
                Palate = texts.Palate,
                Finish = texts.Finish,
            };
        }

        private static T Stored<T>(Result<T> parsed)
            where T : notnull =>
            parsed.Match(
                value => value,
                invalid =>
                    throw new InvalidOperationException(
                        $"A stored Bottle breaks the rule {invalid.Code}."
                    )
            );
    }

    private sealed record MenuTextsRow(
        Guid BottleId,
        string Language,
        string? Description,
        string? Nose,
        string? Palate,
        string? Finish
    );
}
