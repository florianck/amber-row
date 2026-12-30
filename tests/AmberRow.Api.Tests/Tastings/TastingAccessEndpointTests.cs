namespace AmberRow.Api.Tests.Tastings;

using System.Net;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;
using static TastingBrowsing;

public sealed class TastingAccessEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task An_Owner_outside_the_Cabinet_neither_reads_nor_changes_its_Tastings()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var home = await CreateCabinet(florian);
        var nikos = await CreateCabinet(niko);
        Guid[] two =
        [
            await AddWhisky(florian, home, "Ardbeg"),
            await AddWhisky(florian, home, "Balvenie"),
        ];
        var id = (await LineUp(florian, home, "Samstag", two)).GetProperty("id").GetGuid();

        await AssertNotFound(await Read(niko, id));
        await AssertNotFound(await Discard(niko, id));
        await AssertNotFound(
            await niko.GetAsync(Uri($"/api/cabinets/{home}/tastings"), Cancellation)
        );
        await AssertNotFound(
            await LineUp(
                niko,
                home,
                new
                {
                    title = "Meins",
                    tasters = 2,
                    bottleIds = two,
                }
            )
        );
        Assert.Empty(await ListedTastings(niko, nikos));
        Assert.Equal(
            id,
            Assert.Single(await ListedTastings(florian, home)).GetProperty("id").GetGuid()
        );
    }

    [Fact]
    public async Task Every_Member_reads_lines_up_and_deletes_until_the_membership_ends()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var home = await CreateCabinet(florian);
        Guid[] two =
        [
            await AddWhisky(florian, home, "Ardbeg"),
            await AddWhisky(florian, home, "Balvenie"),
        ];
        var florians = (await LineUp(florian, home, "Freitag", two)).GetProperty("id").GetGuid();
        await Join(florian, niko, home);

        (await Read(niko, florians)).EnsureSuccessStatusCode();
        var nikos = (await LineUp(niko, home, "Samstag", two)).GetProperty("id").GetGuid();
        (await Discard(niko, florians)).EnsureSuccessStatusCode();
        Assert.Single(await ListedTastings(niko, home));

        var nikoId = (await Json(await niko.GetAsync(Uri("/api/auth/me"), Cancellation)))
            .GetProperty("id")
            .GetGuid();
        (
            await florian.DeleteAsync(Uri($"/api/cabinets/{home}/members/{nikoId}"), Cancellation)
        ).EnsureSuccessStatusCode();

        await AssertNotFound(await Read(niko, nikos));
        await AssertNotFound(await Discard(niko, nikos));
        await AssertNotFound(
            await niko.GetAsync(Uri($"/api/cabinets/{home}/tastings"), Cancellation)
        );
        Assert.Single(await ListedTastings(florian, home));
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_reaches_Tastings()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var home = await CreateCabinet(florian);
        Guid[] two =
        [
            await AddWhisky(florian, home, "Ardbeg"),
            await AddWhisky(florian, home, "Balvenie"),
        ];
        var id = (await LineUp(florian, home, "Samstag", two)).GetProperty("id").GetGuid();
        using var stranger = app.CreateBrowser();

        foreach (
            var response in new[]
            {
                await stranger.GetAsync(Uri($"/api/cabinets/{home}/tastings"), Cancellation),
                await LineUp(
                    stranger,
                    home,
                    new
                    {
                        title = "Meins",
                        tasters = 2,
                        bottleIds = two,
                    }
                ),
                await Read(stranger, id),
                await Discard(stranger, id),
            }
        )
        {
            await AssertProblem(response, HttpStatusCode.Unauthorized, "auth.signed-out");
        }

        Assert.Single(await ListedTastings(florian, home));
    }

    [Fact]
    public async Task A_Bottle_of_another_Cabinet_is_never_lined_up()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var home = await CreateCabinet(florian);
        var office = await CreateCabinet(florian);
        var mine = await AddWhisky(florian, home, "Ardbeg");
        Guid[] foreign =
        [
            await AddWhisky(florian, office, "Balvenie"),
            await AddWhisky(niko, await CreateCabinet(niko), "Clynelish"),
            Guid.NewGuid(),
        ];

        foreach (var other in foreign)
        {
            await AssertProblem(
                await LineUp(
                    florian,
                    home,
                    new
                    {
                        title = "Samstag",
                        tasters = 4,
                        bottleIds = new[] { mine, other },
                    }
                ),
                HttpStatusCode.BadRequest,
                "tastings.bottle-not-suitable"
            );
        }

        Assert.Empty(await ListedTastings(florian, home));
    }

    private static Task AssertNotFound(HttpResponseMessage response) =>
        AssertProblem(response, HttpStatusCode.NotFound, "tastings.not-found");
}
