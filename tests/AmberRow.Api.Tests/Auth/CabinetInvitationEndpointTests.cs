namespace AmberRow.Api.Tests.Auth;

using System.Net;
using System.Net.Http.Json;
using AmberRow.Api.Tests.Testing;
using static AmberRow.Api.Tests.Bottles.BottleBrowsing;

public sealed class CabinetInvitationEndpointTests(PostgresServer postgres)
{
    [Fact]
    public async Task Anyone_looks_up_a_Cabinet_Invitation_with_the_token_in_the_body()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        var token = await InviteInto(florian, cabinet);
        using var stranger = app.CreateBrowser();

        using var response = await stranger.PostAsJsonAsync(
            Uri("/api/auth/invitations/lookup"),
            new { invitationToken = token },
            Cancellation
        );

        Assert.Equal(
            """{"sender":"florian","cabinetName":"Zuhause","status":"open"}""",
            (await Json(response)).ToString()
        );
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
        await AssertProblem(
            await stranger.PostAsJsonAsync(
                Uri("/api/auth/invitations/lookup"),
                new { invitationToken = "unknown" },
                Cancellation
            ),
            HttpStatusCode.Forbidden,
            "auth.invitation-unknown"
        );
    }

    [Fact]
    public async Task Sent_Invitations_carry_their_Cabinet()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        var cabinet = await CreateCabinet(florian);
        await InviteInto(florian, cabinet);

        var sent = Assert.Single(
            (
                await Json(await florian.GetAsync(Uri("/api/auth/invitations"), Cancellation))
            ).EnumerateArray()
        );

        Assert.Equal(cabinet, sent.GetProperty("cabinetId").GetGuid());
        Assert.Equal("Zuhause", sent.GetProperty("cabinetName").GetString());
    }

    [Fact]
    public async Task A_Cabinet_Invitation_into_a_Cabinet_one_is_not_a_Member_of_is_not_found()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var cabinet = await CreateCabinet(florian);

        await AssertProblem(
            await niko.PostAsync(
                Uri($"/api/auth/invitations?cabinetId={cabinet}"),
                content: null,
                Cancellation
            ),
            HttpStatusCode.NotFound,
            "auth.cabinet-not-found"
        );
    }

    [Fact]
    public async Task Accepting_needs_a_signed_in_Owner_and_refuses_a_plain_Invitation()
    {
        await using var app = await postgres.StartApp();
        using var florian = await SignedInFirstOwner(app);
        using var niko = await SignedInInvitedOwner(app, florian, "niko");
        var plain = (
            await Json(
                await florian.PostAsync(Uri("/api/auth/invitations"), content: null, Cancellation)
            )
        )
            .GetProperty("token")
            .GetString();
        using var stranger = app.CreateBrowser();

        await AssertProblem(
            await niko.PostAsJsonAsync(
                Uri("/api/auth/invitations/acceptance"),
                new { invitationToken = plain },
                Cancellation
            ),
            HttpStatusCode.BadRequest,
            "auth.invitation-without-cabinet"
        );
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (
                await stranger.PostAsJsonAsync(
                    Uri("/api/auth/invitations/acceptance"),
                    new { invitationToken = plain },
                    Cancellation
                )
            ).StatusCode
        );
    }

    private static async Task<string?> InviteInto(HttpClient member, Guid cabinet) =>
        (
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
}
