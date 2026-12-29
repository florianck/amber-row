namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tests.Testing;

public sealed class BottleChangeTests
{
    private static readonly CabinetId Home = CabinetId.NewRandom();
    private static readonly CabinetId Office = CabinetId.NewRandom();

    private static readonly BottleDraft Cointreau = new()
    {
        Name = "Cointreau",
        SpiritCategory = SpiritCategory.Liqueur,
    };

    private readonly Bottle bottle = Bottle
        .Add(Home, addedByAMember: true, Cointreau, storedPhotos: [])
        .Succeeded();

    [Theory]
    [InlineData(false, false, true)]
    [InlineData(true, false, false)]
    [InlineData(false, true, false)]
    [InlineData(true, true, false)]
    public void A_Bottle_is_on_the_Menu_unless_it_is_Off_menu_or_Finished(
        bool offMenu,
        bool finished,
        bool onMenu
    )
    {
        Change(new BottleChanges { OffMenu = offMenu, Finished = finished }).Succeeded();

        Assert.Equal((offMenu, finished, onMenu), Switches());
    }

    [Fact]
    public void Off_menu_and_Finished_are_undone_one_at_a_time()
    {
        Change(new BottleChanges { OffMenu = true }).Succeeded();
        Change(new BottleChanges { Finished = true }).Succeeded();
        Assert.Equal((true, true, false), Switches());

        Change(new BottleChanges { Finished = false }).Succeeded();
        Assert.Equal((true, false, false), Switches());

        Change(new BottleChanges { OffMenu = false }).Succeeded();
        Assert.Equal((false, false, true), Switches());
    }

    [Fact]
    public void A_correction_keeps_the_switches()
    {
        Change(new BottleChanges { OffMenu = true, Finished = true }).Succeeded();

        Change(new BottleChanges { Draft = Cointreau with { Name = "Cointreau Noir" } })
            .Succeeded();

        Assert.Equal("Cointreau Noir", bottle.Name);
        Assert.Equal((true, true, false), Switches());
    }

    [Fact]
    public void A_Member_of_the_target_Cabinet_moves_a_Bottle_there()
    {
        Change(new BottleChanges { Cabinet = Office }, movedByAMemberOfTheTarget: true).Succeeded();

        Assert.Equal(Office, bottle.Cabinet);
    }

    [Fact]
    public void A_move_by_no_Member_of_the_target_Cabinet_is_refused_with_all_its_changes()
    {
        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            Change(
                    new BottleChanges
                    {
                        Cabinet = Office,
                        Draft = Cointreau with { Name = "Cointreau Noir" },
                        OffMenu = true,
                    }
                )
                .Failed()
        );

        Assert.Equal(Home, bottle.Cabinet);
        Assert.Equal("Cointreau", bottle.Name);
        Assert.False(bottle.IsOffMenu);
    }

    private (bool OffMenu, bool Finished, bool OnMenu) Switches() =>
        (bottle.IsOffMenu, bottle.IsFinished, bottle.IsOnMenu);

    private Result Change(BottleChanges changes, bool movedByAMemberOfTheTarget = false) =>
        bottle.Change(changes, movedByAMemberOfTheTarget);
}
