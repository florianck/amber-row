namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class BottleMoveAndDeletionEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task Moving_a_Bottle_is_a_change_of_its_Cabinet_id()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var home = await CreateCabinet(florian);
        var office = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, home, Metaxa))).GetProperty("id").GetGuid();

        var moved = await Json(await Edit(florian, bottle, new { cabinetId = office }));

        Assert.Equal(office, moved.GetProperty("cabinetId").GetGuid());
        Assert.Equal("Metaxa 12 Stars", moved.GetProperty("name").GetString());
        Assert.Empty(await Listed(florian, home));
        Assert.Equal(bottle, Assert.Single(await Listed(florian, office)));
    }

    [Fact]
    public async Task A_Bottle_never_moves_into_another_Owners_Cabinet()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var home = await CreateCabinet(florian);
        var nikos = await CreateCabinet(niko);
        var bottle = (await Json(await Add(florian, home, Metaxa))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Edit(florian, bottle, new { cabinetId = nikos, finished = true }),
            HttpStatusCode.NotFound,
            "bottles.cabinet-not-found"
        );

        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation));
        Assert.Equal(home, found.GetProperty("cabinetId").GetGuid());
        Assert.False(found.GetProperty("finished").GetBoolean());
        Assert.Empty(await Listed(niko, nikos));
    }

    [Fact]
    public async Task A_deleted_Bottle_is_gone()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var home = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, home, Metaxa))).GetProperty("id").GetGuid();

        using var deleted = await florian.DeleteAsync(Uri($"/api/bottles/{bottle}"), Cancellation);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        await AssertProblem(
            await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        Assert.Empty(await Listed(florian, home));
    }

    [Fact]
    public async Task Another_Owners_or_an_unknown_Bottle_is_not_deleted()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var home = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, home, Metaxa))).GetProperty("id").GetGuid();

        await AssertProblem(
            await niko.DeleteAsync(Uri($"/api/bottles/{bottle}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        await AssertProblem(
            await florian.DeleteAsync(Uri($"/api/bottles/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        Assert.Equal(bottle, Assert.Single(await Listed(florian, home)));
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_deletes_a_Bottle()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await stranger.DeleteAsync(Uri($"/api/bottles/{Guid.NewGuid()}"), Cancellation),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private static async Task<Guid[]> Listed(HttpClient browser, Guid cabinet) =>
        [
            .. (
                await Json(
                    await browser.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            )
                .EnumerateArray()
                .Select(listed => listed.GetProperty("id").GetGuid()),
        ];
}
