namespace AmberRow.Api.Tests.Tastings;

using System.Net;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;
using static TastingBrowsing;

public sealed class TastingLineUpEndpointTests(PostgresServer postgres, PhotoStoreServer photoStore)
{
    [Fact]
    public async Task A_Member_changes_the_Line_up_and_completes_the_Tasting_with_a_Favourite()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var (cabinet, id, drams) = await LinedUp(florian);
        var added = await AddWhisky(florian, cabinet, "Caol Ila");

        using var changed = await SetLineUp(
            florian,
            id,
            new { dramId = drams[1] },
            new { bottleId = added }
        );
        using var completed = await Complete(florian, id, drams[1]);
        var read = await Json(await Read(florian, id));

        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        Assert.Equal(
            [drams[1].ToString(), "Caol Ila"],
            (await Json(changed))
                .GetProperty("drams")
                .EnumerateArray()
                .Select(
                    (dram, position) => dram.GetProperty(position == 0 ? "id" : "name").GetString()
                ),
            StringComparer.Ordinal
        );
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        Assert.Equal((await Json(completed)).ToString(), read.ToString());
        Assert.Equal(drams[1], read.GetProperty("favouriteDramId").GetGuid());
        Assert.Equal(JsonValueKind.String, read.GetProperty("completedAt").ValueKind);
    }

    [Fact]
    public async Task A_change_that_breaks_a_rule_is_a_bad_request()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var (cabinet, id, drams) = await LinedUp(florian);
        object[] both =
        [
            new { dramId = drams[0] },
            new { dramId = drams[1], bottleId = Guid.NewGuid() },
        ];

        (object?[] LineUp, string Code)[] refused =
        [
            ([new { dramId = drams[0] }], "tastings.bottle-count-out-of-range"),
            (both, "tastings.line-up-entry-invalid"),
            ([new { dramId = drams[0] }, new { }], "tastings.line-up-entry-invalid"),
            ([new { dramId = drams[0] }, null], "tastings.line-up-entry-invalid"),
            ([new { dramId = drams[0] }, new { dramId = drams[0] }], "tastings.bottle-repeated"),
            (
                [new { dramId = drams[0] }, new { bottleId = Guid.NewGuid() }],
                "tastings.bottle-not-suitable"
            ),
        ];

        foreach (var (lineUp, code) in refused)
        {
            await AssertProblem(
                await SetLineUp(florian, id, lineUp),
                HttpStatusCode.BadRequest,
                code
            );
        }

        await AssertProblem(
            await Complete(florian, id, Guid.NewGuid()),
            HttpStatusCode.BadRequest,
            "tastings.favourite-unknown"
        );
        Assert.Single(await ListedTastings(florian, cabinet));
    }

    [Fact]
    public async Task A_removed_Dram_and_a_completed_Tasting_are_conflicts()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var (_, id, drams) = await LinedUp(florian);
        object[] reversed = [new { dramId = drams[1] }, new { dramId = drams[0] }];

        await AssertProblem(
            await SetLineUp(
                florian,
                id,
                new { dramId = drams[0] },
                new { dramId = Guid.NewGuid() }
            ),
            HttpStatusCode.Conflict,
            "tastings.dram-gone"
        );
        (await Complete(florian, id)).EnsureSuccessStatusCode();
        await AssertProblem(
            await SetLineUp(florian, id, reversed),
            HttpStatusCode.Conflict,
            "tastings.already-completed"
        );
    }

    [Fact]
    public async Task Changing_or_completing_an_unknown_Tasting_finds_nothing()
    {
        await using var app = await StartApp();
        using var florian = await SignedInFirstOwner(app);
        var unknown = Guid.NewGuid();

        await AssertProblem(
            await SetLineUp(florian, unknown, new { dramId = Guid.NewGuid() }),
            HttpStatusCode.NotFound,
            "tastings.not-found"
        );
        await AssertProblem(
            await Complete(florian, unknown),
            HttpStatusCode.NotFound,
            "tastings.not-found"
        );
    }

    private static async Task<(Guid Cabinet, Guid Tasting, Guid[] Drams)> LinedUp(
        HttpClient browser
    )
    {
        var cabinet = await CreateCabinet(browser);
        var tasting = await LineUp(
            browser,
            cabinet,
            "Samstagabend",
            await AddWhisky(browser, cabinet, "Ardbeg", 46m),
            await AddWhisky(browser, cabinet, "Balvenie", 40m)
        );
        return (
            cabinet,
            tasting.GetProperty("id").GetGuid(),
            [
                .. tasting
                    .GetProperty("drams")
                    .EnumerateArray()
                    .Select(dram => dram.GetProperty("id").GetGuid()),
            ]
        );
    }

    private async Task<AmberRowApp> StartApp() =>
        new(await postgres.CreateMigratedDatabase(), new FakeClock(), photoStore);
}
