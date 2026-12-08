namespace AmberRow.Api.Tests.Cabinets;

using System.Net;
using System.Net.Http.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class MemberEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task Members_are_listed_by_owner_id_and_username_with_the_caller_marked()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);
        await Join(florian, niko, cabinet);
        var nikoId = (await Json(await niko.GetAsync(Uri("/api/auth/me"), Cancellation)))
            .GetProperty("id")
            .GetGuid();
        var florianId = (await Json(await florian.GetAsync(Uri("/api/auth/me"), Cancellation)))
            .GetProperty("id")
            .GetGuid();

        var members = await Json(
            await niko.GetAsync(Uri($"/api/cabinets/{cabinet}/members"), Cancellation)
        );

        Assert.Equal(
            $$"""[{"ownerId":"{{florianId}}","username":"florian","isYou":false},{"ownerId":"{{nikoId}}","username":"niko","isYou":true}]""",
            members.ToString()
        );
    }

    [Fact]
    public async Task Leaving_answers_no_content_and_the_last_Member_is_a_conflict()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);
        await Join(florian, niko, cabinet);

        Assert.Equal(
            HttpStatusCode.NoContent,
            (
                await niko.DeleteAsync(
                    Uri($"/api/cabinets/{cabinet}/members/{await IdOf(niko)}"),
                    Cancellation
                )
            ).StatusCode
        );
        await AssertProblem(
            await florian.DeleteAsync(
                Uri($"/api/cabinets/{cabinet}/members/{await IdOf(florian)}"),
                Cancellation
            ),
            HttpStatusCode.Conflict,
            "cabinets.last-member"
        );
    }

    [Fact]
    public async Task Ending_a_membership_of_a_Cabinet_one_is_not_in_or_of_a_non_Member_is_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);

        await AssertProblem(
            await niko.DeleteAsync(
                Uri($"/api/cabinets/{cabinet}/members/{await IdOf(florian)}"),
                Cancellation
            ),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
        await AssertProblem(
            await florian.DeleteAsync(
                Uri($"/api/cabinets/{cabinet}/members/{await IdOf(niko)}"),
                Cancellation
            ),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
        await AssertProblem(
            await niko.GetAsync(Uri($"/api/cabinets/{cabinet}/members"), Cancellation),
            HttpStatusCode.NotFound,
            "cabinets.not-found"
        );
    }

    [Fact]
    public async Task The_Menu_of_a_shared_Cabinet_carries_no_Member_data()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);
        await Join(florian, niko, cabinet);
        (await Add(niko, cabinet, Metaxa)).EnsureSuccessStatusCode();
        using var guest = app.CreateBrowser();

        var menu = (
            await Json(await guest.GetAsync(Uri($"/api/menus/{cabinet}"), Cancellation))
        ).ToString();

        Assert.DoesNotContain("niko", menu, StringComparison.Ordinal);
        Assert.DoesNotContain("florian", menu, StringComparison.Ordinal);
        Assert.DoesNotContain((await IdOf(niko)).ToString(), menu, StringComparison.Ordinal);
        Assert.DoesNotContain("member", menu, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Metaxa 12 Stars", menu, StringComparison.Ordinal);
    }

    private static async Task Join(HttpClient member, HttpClient joiner, Guid cabinet)
    {
        var token = (
            await Json(
                await member.PostAsync(
                    Uri($"/api/auth/invitations?cabinetId={cabinet}"),
                    content: null,
                    Cancellation
                )
            )
        )
            .GetProperty("token")
            .GetString();
        var joined = await Json(
            await joiner.PostAsJsonAsync(
                Uri("/api/auth/invitations/acceptance"),
                new { invitationToken = token },
                Cancellation
            )
        );
        Assert.Equal(cabinet, joined.GetProperty("cabinetId").GetGuid());
    }

    private static async Task<Guid> IdOf(HttpClient owner) =>
        (await Json(await owner.GetAsync(Uri("/api/auth/me"), Cancellation)))
            .GetProperty("id")
            .GetGuid();
}
