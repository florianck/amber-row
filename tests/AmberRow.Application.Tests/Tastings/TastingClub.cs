namespace AmberRow.Application.Tests.Tastings;

using AmberRow.Application.Bottles;
using AmberRow.Application.Tastings;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using Npgsql;

internal sealed class TastingClub(AmberRowTestHost host)
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public static BottleDraft Whisky(string name, decimal alcoholByVolume = 43m) =>
        new()
        {
            Name = name,
            SpiritCategory = SpiritCategory.Whisky,
            AlcoholByVolume = alcoholByVolume,
        };

    public async Task<BottleId> Add(CabinetId cabinet, BottleDraft draft) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Add(cabinet, draft, Cancellation)
            )
        )
            .Succeeded()
            .Id;

    public async Task Edit(BottleId bottle, BottleChanges changes) =>
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.Edit(bottle, changes, Cancellation)
            )
        ).Succeeded();

    public async Task DeleteBottle(BottleId bottle) =>
        (
            await host.Use<Bottles, Result>(bottles => bottles.Delete(bottle, Cancellation))
        ).Succeeded();

    public async Task<PhotoKey> GivePhoto(BottleId bottle)
    {
        var photo = (
            await host.Use<Bottles, Result<PhotoKey>>(bottles =>
                bottles.StorePhoto(TestPhotos.Jpeg(20, 20), Cancellation)
            )
        ).Succeeded();
        (
            await host.Use<Bottles, Result<BottleDetails>>(bottles =>
                bottles.AddPhoto(bottle, photo, Cancellation)
            )
        ).Succeeded();
        return photo;
    }

    public Task<Result<TastingDetails>> LineUp(
        CabinetId cabinet,
        params IReadOnlyList<BottleId> bottles
    ) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.LineUpByHand(
                cabinet,
                new TastingByHand("Samstagabend", Tasters: 4, bottles),
                Cancellation
            )
        );

    public Task<Result<TastingDetails>> Suggest(
        CabinetId cabinet,
        int count,
        int tasters = 4,
        string? wish = null
    ) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.Suggest(cabinet, new TastingRequest(count, tasters, wish), Cancellation)
        );

    public Task<Result<TastingDetails>> SetLineUp(
        TastingId tasting,
        params IReadOnlyList<LineUpEntry> lineUp
    ) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.SetLineUp(tasting, lineUp, Cancellation)
        );

    public Task<Result<TastingDetails>> Complete(TastingId tasting, DramId? favourite) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.Complete(tasting, favourite, Cancellation)
        );

    public Task<Result<TastingDetails>> Find(TastingId tasting) =>
        host.Use<Tastings, Result<TastingDetails>>(tastings =>
            tastings.Find(tasting, Cancellation)
        );

    public Task<Result> Delete(TastingId tasting) =>
        host.Use<Tastings, Result>(tastings => tastings.Delete(tasting, Cancellation));

    public async Task<string> Stored(params IReadOnlyList<string> tables)
    {
        await using var connection = new NpgsqlConnection(host.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var command = new NpgsqlCommand(
            """
            SELECT string_agg(
                query_to_xml(format('SELECT * FROM %I', name), true, false, '')::text,
                E'\n'
            )
            FROM unnest(@tables) AS name
            """,
            connection
        );
        command.Parameters.AddWithValue("tables", tables.ToArray());
        return (string?)await command.ExecuteScalarAsync(Cancellation) ?? "";
    }
}
