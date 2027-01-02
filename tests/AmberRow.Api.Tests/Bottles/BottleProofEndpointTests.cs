namespace AmberRow.Api.Tests.Bottles;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmberRow.Api.Tests.Testing;
using AmberRow.Application;
using AmberRow.Domain;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class BottleProofEndpointTests(PostgresServer postgres)
{
    private const string Address = "https://proof.example/ardbeg";

    private static readonly DateOnly ReadOn = new(2027, 1, 2);

    [Fact]
    public async Task A_Member_reads_each_value_with_its_Proof_in_form_order()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var added = await Json(await Add(florian, cabinet, Ardbeg(Receipt(app))));

        var proofs = added.GetProperty("proofs");
        Assert.Equal(
            [
                """{"field":"name","kind":"own-entry","noAgeStatement":false,"evidence":[],"readOn":null}""",
                """{"field":"spirit-category","kind":"own-entry","noAgeStatement":false,"evidence":[],"readOn":null}""",
                """{"field":"age-in-years","kind":"web","noAgeStatement":true,"evidence":[{"quote":"Quoted from the shop","url":"https://proof.example/ardbeg"}],"readOn":"2027-01-02"}""",
                """{"field":"alcohol-by-volume","kind":"label","noAgeStatement":false,"evidence":[{"quote":"54,2 % vol","url":null}],"readOn":null}""",
                """{"field":"nose","kind":"web","noAgeStatement":false,"evidence":[{"quote":"Quoted from the shop","url":"https://proof.example/ardbeg"},{"quote":"Smoke","url":"https://proof.example/ardbeg"}],"readOn":"2027-01-02"}""",
            ],
            proofs.EnumerateArray().Select(proof => proof.ToString()),
            StringComparer.Ordinal
        );
        var id = added.GetProperty("id").GetGuid();
        var found = await Json(await florian.GetAsync(Uri($"/api/bottles/{id}"), Cancellation));
        Assert.Equal(proofs.ToString(), found.GetProperty("proofs").ToString());

        var edited = await Json(
            await Edit(florian, id, new { details = Ardbeg(receipts: [], nose: "Peat") })
        );
        Assert.Equal("own-entry", KindOf(edited, "nose"));
        Assert.Equal("label", KindOf(edited, "alcohol-by-volume"));
        var reread = await Json(await florian.GetAsync(Uri($"/api/bottles/{id}"), Cancellation));
        Assert.Equal(
            edited.GetProperty("proofs").ToString(),
            reread.GetProperty("proofs").ToString()
        );

        var listed = await Json(
            await florian.GetAsync(Uri($"/api/cabinets/{cabinet}/bottles"), Cancellation)
        );
        Assert.DoesNotContain("proof", listed.ToString(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_client_without_Receipts_saves_as_before_and_keeps_the_Proofs_of_unchanged_values()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var old = await Json(await Add(florian, cabinet, Metaxa));
        var proven = await Json(await Add(florian, cabinet, Ardbeg(Receipt(app))));
        var edited = await Json(
            await Edit(
                florian,
                proven.GetProperty("id").GetGuid(),
                new { details = Ardbeg(receipts: null, nose: "Peat") }
            )
        );

        Assert.Empty(old.GetProperty("proofs").EnumerateArray());
        Assert.Null(KindOf(edited, "nose"));
        Assert.Equal("web", KindOf(edited, "age-in-years"));
        Assert.Equal("own-entry", KindOf(edited, "name"));
    }

    [Theory]
    [InlineData("tampered")]
    [InlineData("truncated")]
    [InlineData("foreign")]
    [InlineData("nonsense")]
    public async Task A_Receipt_that_cannot_be_read_is_ignored_and_nothing_is_called_typed(
        string fault
    )
    {
        await using var app = await postgres.StartApp();
        await using var elsewhere = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var receipt = Receipt(app);
        var unreadable = fault switch
        {
            "tampered" => receipt[..40] + (receipt[40] == 'A' ? 'B' : 'A') + receipt[41..],
            "truncated" => receipt[..(receipt.Length / 2)],
            "foreign" => Receipt(elsewhere),
            _ => "no Receipt at all",
        };

        var alone = await Json(await Add(florian, cabinet, Ardbeg(unreadable)));
        var besideAGoodOne = await Json(
            await Add(florian, cabinet, Ardbeg(receipts: [unreadable, receipt]))
        );

        Assert.Empty(alone.GetProperty("proofs").EnumerateArray());
        Assert.Equal(
            ["age-in-years", "alcohol-by-volume", "nose"],
            besideAGoodOne
                .GetProperty("proofs")
                .EnumerateArray()
                .Select(proof => proof.GetProperty("field").GetString()),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task A_null_among_the_Receipts_is_one_that_cannot_be_read()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        var added = await Json(
            await Add(
                florian,
                cabinet,
                new
                {
                    name = "Ardbeg",
                    spiritCategory = "whisky",
                    receipts = new string?[] { null },
                }
            )
        );

        Assert.Empty(added.GetProperty("proofs").EnumerateArray());
    }

    [Fact]
    public async Task More_than_ten_Receipts_or_one_above_64_KB_are_a_bad_request()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);

        await AssertProblem(
            await Add(florian, cabinet, Ardbeg([.. Enumerable.Repeat("r", 11)])),
            HttpStatusCode.BadRequest,
            "bottles.receipts-too-large"
        );
        await AssertProblem(
            await Add(florian, cabinet, Ardbeg(receipts: [new string('r', 65_537)])),
            HttpStatusCode.BadRequest,
            "bottles.receipts-too-large"
        );
    }

    [Fact]
    public async Task Only_a_Member_reads_the_Proofs_and_no_Menu_ever_returns_them()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        using var guest = app.CreateBrowser();
        var cabinet = await CreateCabinet(florian);
        var receipt = Receipt(app);
        var id = (await Json(await Add(florian, cabinet, Ardbeg(receipt))))
            .GetProperty("id")
            .GetGuid();

        await AssertProblem(
            await niko.GetAsync(Uri($"/api/bottles/{id}"), Cancellation),
            HttpStatusCode.NotFound,
            "bottles.not-found"
        );
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await guest.GetAsync(Uri($"/api/bottles/{id}"), Cancellation)).StatusCode
        );

        string[] menuEndpoints = [$"/api/menus/{cabinet}", $"/api/menus/{cabinet}/link"];
        foreach (var path in menuEndpoints)
        {
            var browser = path.EndsWith("/link", StringComparison.Ordinal) ? florian : guest;
            var menu = (await Json(await browser.GetAsync(Uri(path), Cancellation))).ToString();
            foreach (
                var secret in (string[])
                    ["proof", "receipt", receipt, "Quoted from the shop", "54,2 % vol", Address]
            )
            {
                Assert.DoesNotContain(secret, menu, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    [Theory]
    [InlineData("bottle")]
    [InlineData("cabinet")]
    [InlineData("account")]
    public async Task Deleting_a_Bottle_its_Cabinet_or_the_account_leaves_no_Proof(string what)
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var id = (await Json(await Add(florian, cabinet, Ardbeg(Receipt(app)))))
            .GetProperty("id")
            .GetGuid();
        Assert.NotEqual(0, await StoredProofs(app));

        using var deleted = what switch
        {
            "bottle" => await florian.DeleteAsync(Uri($"/api/bottles/{id}"), Cancellation),
            "cabinet" => await florian.DeleteAsync(Uri($"/api/cabinets/{cabinet}"), Cancellation),
            _ => await florian.PostAsJsonAsync(
                Uri("/api/auth/account-deletion"),
                new { username = "florian" },
                Cancellation
            ),
        };

        deleted.EnsureSuccessStatusCode();
        Assert.Equal(0, await StoredProofs(app));
    }

    private static string? KindOf(JsonElement bottle, string field) =>
        bottle
            .GetProperty("proofs")
            .EnumerateArray()
            .Where(proof => proof.GetProperty("field").GetString() == field)
            .Select(proof => proof.GetProperty("kind").GetString())
            .SingleOrDefault();

    private static string Receipt(AmberRowApp app)
    {
        var web = Proof.Web([new(Address, "Quoted from the shop")], ReadOn);
        var twice = Proof.Web(
            [new(Address, "Quoted from the shop"), new(Address, "Smoke")],
            ReadOn
        );
        Assert.NotNull(web);
        Assert.NotNull(twice);
        return app
            .Services.GetRequiredService<IReceipts>()
            .Issue([
                new(ProvableField.AgeInYears, Value: null, web),
                new(ProvableField.AlcoholByVolume, "54.2", Proof.Label("54,2 % vol")),
                new(ProvableField.Nose, "Smoke", twice),
            ]);
    }

    private static object Ardbeg(string receipt) => Ardbeg(receipts: [receipt]);

    private static object Ardbeg(string[]? receipts, string nose = "Smoke") =>
        new
        {
            name = "Ardbeg Uigeadail",
            spiritCategory = "whisky",
            alcoholByVolume = 54.2m,
            texts = new[] { new { language = "de", nose } },
            receipts,
        };

    private static async Task<long> StoredProofs(AmberRowApp app)
    {
        await using var connection = new NpgsqlConnection(app.ConnectionString);
        await connection.OpenAsync(Cancellation);
        await using var count = new NpgsqlCommand("SELECT count(*) FROM bottle_proofs", connection);
        return (long)(await count.ExecuteScalarAsync(Cancellation) ?? -1L);
    }
}
