namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class BottleEditEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task Off_menu_and_Finished_are_flipped_one_at_a_time_and_undone()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        var offMenu = await Json(await Edit(florian, bottle, new { offMenu = true }));
        var finishedToo = await Json(await Edit(florian, bottle, new { finished = true }));
        var backOnMenu = await Json(
            await Edit(florian, bottle, new { offMenu = false, finished = false })
        );

        Assert.Equal((true, false, false), Switches(offMenu));
        Assert.Equal((true, true, false), Switches(finishedToo));
        Assert.Equal((false, false, true), Switches(backOnMenu));
        Assert.Equal("Metaxa 12 Stars", backOnMenu.GetProperty("name").GetString());
        Assert.Equal(
            "Honig",
            Assert
                .Single(backOnMenu.GetProperty("texts").EnumerateArray())
                .GetProperty("nose")
                .GetString()
        );
    }

    [Fact]
    public async Task The_Owner_sets_a_Stock_and_opens_the_next_bottle_until_only_Finished_is_left()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (
            await Json(
                await Add(
                    florian,
                    cabinet,
                    new
                    {
                        name = "Monkey 47",
                        spiritCategory = "gin",
                        stock = 2,
                    }
                )
            )
        )
            .GetProperty("id")
            .GetGuid();

        await AssertProblem(
            await Edit(florian, bottle, new { finished = true }),
            HttpStatusCode.Conflict,
            "bottles.next-bottle-left"
        );
        var opened = await Json(await Edit(florian, bottle, new { openNext = true }));
        await AssertProblem(
            await Edit(florian, bottle, new { openNext = true }),
            HttpStatusCode.Conflict,
            "bottles.no-next-bottle"
        );

        Assert.Equal(1, opened.GetProperty("stock").GetInt32());
        Assert.Equal((false, false, true), Switches(opened));
        var finished = await Json(await Edit(florian, bottle, new { finished = true }));
        Assert.Equal((false, true, false), Switches(finished));
    }

    [Fact]
    public async Task The_Cabinet_list_shows_whether_a_Bottle_is_Off_menu_or_Finished()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        (await Edit(florian, bottle, new { finished = true })).EnsureSuccessStatusCode();

        var listed = Assert.Single(
            (
                await Json(
                    await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
                )
            ).EnumerateArray()
        );
        Assert.Equal((false, true, false), Switches(listed));
    }

    [Fact]
    public async Task An_Owner_corrects_the_details_and_gets_the_edited_Bottle_back()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        using var edited = await Edit(
            florian,
            bottle,
            new
            {
                details = new
                {
                    name = "Metaxa Private Reserve",
                    spiritCategory = "other",
                    texts = new[] { new { language = "de", finish = "Lang" } },
                },
                offMenu = true,
            }
        );

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation));
        Assert.Equal((await Json(edited)).ToString(), found.ToString());
        Assert.Equal("Metaxa Private Reserve", found.GetProperty("name").GetString());
        Assert.Equal("other", found.GetProperty("spiritCategory").GetString());
        Assert.Equal(JsonValueKind.Null, found.GetProperty("producer").ValueKind);
        Assert.Equal(
            """{"language":"de","description":null,"nose":null,"palate":null,"finish":"Lang"}""",
            Assert.Single(found.GetProperty("texts").EnumerateArray()).ToString()
        );
        Assert.Equal((true, false, false), Switches(found));
    }

    [Fact]
    public async Task A_correction_that_breaks_a_rule_is_a_bad_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Edit(florian, bottle, new { details = new { name = "Metaxa" }, finished = true }),
            HttpStatusCode.BadRequest,
            "bottles.spirit-category-required"
        );
        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation));
        Assert.Equal((false, false, true), Switches(found));
    }

    [Fact]
    public async Task Another_Owners_or_an_unknown_Bottle_is_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);
        var bottle = (await Json(await Add(florian, cabinet, Metaxa))).GetProperty("id").GetGuid();

        await AssertProblem(
            await Edit(niko, bottle, new { finished = true }),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        await AssertProblem(
            await Edit(florian, Guid.NewGuid(), new { finished = true }),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{bottle}"), Cancellation));
        Assert.False(found.GetProperty("finished").GetBoolean());
    }

    [Fact]
    public async Task Only_a_signed_in_Owner_edits_a_Bottle()
    {
        await using var app = await postgres.StartApp();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await Edit(stranger, Guid.NewGuid(), new { finished = true }),
            HttpStatusCode.Unauthorized,
            "auth.signed-out"
        );
    }

    private static (bool OffMenu, bool Finished, bool OnMenu) Switches(JsonElement bottle) =>
        (
            bottle.GetProperty("offMenu").GetBoolean(),
            bottle.GetProperty("finished").GetBoolean(),
            bottle.GetProperty("onMenu").GetBoolean()
        );
}
