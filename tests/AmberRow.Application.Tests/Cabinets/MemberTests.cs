namespace AmberRow.Application.Tests.Cabinets;

using AmberRow.Application.Cabinets;
using AmberRow.Application.Tests.Testing;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Cabinets.Events;

public sealed class MemberTests(AmberRowTestHost host) : IAsyncLifetime
{
    private readonly Club club = new(host);

    private OwnerId florian;
    private OwnerId niko;
    private CabinetId home;

    public async ValueTask InitializeAsync()
    {
        await host.ResetDatabase();
        florian = await club.RegisterFirstOwner("florian");
        niko = await club.RegisterInvited(florian, "niko");
        home = await club.CreateCabinet(florian, "Zuhause");
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task A_new_Cabinet_has_its_creator_as_its_only_Member_marked_as_them() =>
        Assert.Equal(
            [new MemberSummary(florian, "florian", IsYou: true)],
            (await club.Members(florian, home)).Succeeded()
        );

    [Fact]
    public async Task Members_see_each_other_by_username_and_each_is_marked_as_themselves()
    {
        await club.Join(florian, home, niko);

        Assert.Equal(
            [
                new MemberSummary(florian, "florian", IsYou: true),
                new MemberSummary(niko, "niko", IsYou: false),
            ],
            (await club.Members(florian, home)).Succeeded()
        );
        Assert.Equal(
            [
                new MemberSummary(florian, "florian", IsYou: false),
                new MemberSummary(niko, "niko", IsYou: true),
            ],
            (await club.Members(niko, home)).Succeeded()
        );
    }

    [Fact]
    public async Task A_non_Member_sees_neither_the_Cabinet_nor_its_Members_nor_its_Bottles()
    {
        (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded();

        Assert.Equal(CabinetsErrors.NotFound, (await club.Members(niko, home)).Failed());
        Assert.Empty(await club.CabinetsOf(niko));
        Assert.Equal(BottlesErrors.CabinetNotFound, (await club.BottlesIn(niko, home)).Failed());
    }

    [Fact]
    public async Task A_Member_sees_a_shared_Cabinet_beside_their_own()
    {
        var office = await club.CreateCabinet(niko, "Büro");
        await club.Join(florian, home, niko);

        Assert.Equal(
            [new CabinetSummary(office, "Büro"), new CabinetSummary(home, "Zuhause")],
            await club.CabinetsOf(niko)
        );
    }

    [Fact]
    public async Task A_Member_leaves_and_no_longer_sees_the_Cabinet()
    {
        await club.Join(florian, home, niko);

        (await club.EndMembership(niko, home, niko)).Succeeded();

        Assert.Empty(await club.CabinetsOf(niko));
        Assert.Equal(
            [new MemberSummary(florian, "florian", IsYou: true)],
            (await club.Members(florian, home)).Succeeded()
        );
        Assert.Contains(new MembershipEnded(home, niko), host.DomainEvents.Handled);
    }

    [Fact]
    public async Task A_Member_removes_another_who_then_gets_not_found()
    {
        await club.Join(florian, home, niko);
        (await club.AddBottle(niko, home, "Talisker 10")).Succeeded();

        (await club.EndMembership(florian, home, niko)).Succeeded();

        Assert.Equal(CabinetsErrors.NotFound, (await club.Members(niko, home)).Failed());
        Assert.Equal(BottlesErrors.CabinetNotFound, (await club.BottlesIn(niko, home)).Failed());
        Assert.Equal(
            ["Talisker 10"],
            (await club.BottlesIn(florian, home)).Succeeded().Select(bottle => bottle.Name),
            StringComparer.Ordinal
        );
    }

    [Fact]
    public async Task The_last_Member_cannot_leave_and_must_delete_the_Cabinet_instead()
    {
        Assert.Equal(
            CabinetsErrors.LastMember,
            (await club.EndMembership(florian, home, florian)).Failed()
        );

        Assert.Equal(
            [new MemberSummary(florian, "florian", IsYou: true)],
            (await club.Members(florian, home)).Succeeded()
        );
    }

    [Fact]
    public async Task A_non_Member_ends_no_membership()
    {
        Assert.Equal(
            CabinetsErrors.NotFound,
            (await club.EndMembership(niko, home, florian)).Failed()
        );
        Assert.Equal(
            CabinetsErrors.NotFound,
            (await club.EndMembership(florian, home, niko)).Failed()
        );
        Assert.Equal(
            CabinetsErrors.NotFound,
            (await club.EndMembership(florian, new CabinetId(Guid.NewGuid()), florian)).Failed()
        );
    }

    [Fact]
    public async Task Two_Members_leaving_at_once_leave_one_of_them_as_the_last_Member()
    {
        await club.Join(florian, home, niko);

        var leaving = await Task.WhenAll(LeaveConcurrently(florian), LeaveConcurrently(niko));

        Assert.Single(leaving, refusal => refusal == CabinetsErrors.LastMember);
        Assert.Single(leaving, refusal => refusal is null);
        var remaining = leaving[0] is null ? niko : florian;
        Assert.Equal(
            [remaining],
            (await club.Members(remaining, home)).Succeeded().Select(m => m.Owner)
        );
    }

    [Fact]
    public async Task Any_Member_deletes_a_shared_Cabinet_with_its_Bottles()
    {
        await club.Join(florian, home, niko);
        (await club.AddBottle(florian, home, "Lagavulin 16")).Succeeded();

        (await club.DeleteCabinet(niko, home)).Succeeded();

        Assert.Empty(await club.CabinetsOf(florian));
        Assert.Equal(BottlesErrors.CabinetNotFound, (await club.BottlesIn(florian, home)).Failed());
        Assert.Contains(new CabinetDeleted(home), host.DomainEvents.Handled);
    }

    private async Task<Domain.Error?> LeaveConcurrently(OwnerId member)
    {
        await Task.Yield();
        host.CurrentOwner.SignInWithinThisFlow(member);
        return (
            await host.Use<Cabinets, Domain.Result>(cabinets =>
                cabinets.EndMembership(home, member, TestContext.Current.CancellationToken)
            )
        ).IsFailure(out var refused)
            ? refused
            : null;
    }
}
