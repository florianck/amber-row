namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleTests
{
    private static readonly BottleDraft Cointreau = new()
    {
        Name = "Cointreau",
        SpiritCategory = SpiritCategory.Liqueur,
    };

    [Fact]
    public void A_new_Bottle_is_neither_Off_menu_nor_Finished_and_so_on_the_Menu()
    {
        var bottle = Bottle
            .Add(new CabinetId(Guid.NewGuid()), addedByAMember: true, Cointreau, storedPhotos: [])
            .Match(added => added, error => throw new InvalidOperationException(error.Code));

        Assert.False(bottle.IsOffMenu);
        Assert.False(bottle.IsFinished);
        Assert.True(bottle.IsOnMenu);
    }

    [Fact]
    public void A_Bottle_goes_only_into_a_Cabinet_its_adder_is_a_Member_of() =>
        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            Bottle
                .Add(
                    new CabinetId(Guid.NewGuid()),
                    addedByAMember: false,
                    Cointreau,
                    storedPhotos: []
                )
                .Match(added => throw new InvalidOperationException(added.Name), error => error)
        );

    [Fact]
    public void A_Bottle_has_the_Stock_the_Owner_gives_it_and_1_without_one()
    {
        Assert.Equal(4, Added(Cointreau with { Stock = 4 }).Stock);
        Assert.Equal(1, Added(Cointreau).Stock);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(100)]
    public void A_Stock_from_1_to_99_is_kept_and_any_other_refused(int stock)
    {
        Assert.Equal(99, Added(Cointreau with { Stock = 99 }).Stock);
        Assert.Equal(
            BottlesErrors.StockInvalid,
            Bottle
                .Add(
                    new CabinetId(Guid.NewGuid()),
                    addedByAMember: true,
                    Cointreau with
                    {
                        Stock = stock,
                    },
                    storedPhotos: []
                )
                .Match(added => throw new InvalidOperationException(added.Name), error => error)
        );
    }

    [Fact]
    public void Opening_the_next_bottle_lowers_the_Stock_and_keeps_the_Bottle_on_the_Menu()
    {
        var bottle = Added(Cointreau with { Stock = 4 });

        Assert.True(
            bottle
                .Change(new BottleChanges { OpenNext = true }, movedByAMemberOfTheTarget: false)
                .IsSuccess
        );

        Assert.Equal(3, bottle.Stock);
        Assert.False(bottle.IsFinished);
        Assert.True(bottle.IsOnMenu);
    }

    [Fact]
    public void A_corrected_Stock_replaces_the_old_one_before_the_next_bottle_is_opened()
    {
        var bottle = Added(Cointreau with { Stock = 4 });

        Assert.True(
            bottle
                .Change(
                    new BottleChanges { Draft = Cointreau with { Stock = 6 }, OpenNext = true },
                    movedByAMemberOfTheTarget: false
                )
                .IsSuccess
        );
        Assert.Equal(5, bottle.Stock);

        Assert.True(
            bottle
                .Change(
                    new BottleChanges { Draft = Cointreau with { Stock = 1 }, OpenNext = true },
                    movedByAMemberOfTheTarget: false
                )
                .IsFailure(out var refused)
        );
        Assert.Equal(BottlesErrors.NoNextBottle, refused);
        Assert.Equal(5, bottle.Stock);
    }

    [Fact]
    public void A_Bottle_with_a_Stock_of_1_has_no_next_bottle_to_open()
    {
        var bottle = Added(Cointreau);

        Assert.True(
            bottle
                .Change(new BottleChanges { OpenNext = true }, movedByAMemberOfTheTarget: false)
                .IsFailure(out var refused)
        );
        Assert.Equal(BottlesErrors.NoNextBottle, refused);
        Assert.Equal(1, bottle.Stock);
    }

    [Fact]
    public void A_Bottle_is_Finished_only_once_its_Stock_is_down_to_1()
    {
        var bottle = Added(Cointreau with { Stock = 2 });

        Assert.True(
            bottle
                .Change(new BottleChanges { Finished = true }, movedByAMemberOfTheTarget: false)
                .IsFailure(out var refused)
        );
        Assert.Equal(BottlesErrors.NextBottleLeft, refused);
        Assert.False(bottle.IsFinished);

        Assert.True(
            bottle
                .Change(new BottleChanges { OpenNext = true }, movedByAMemberOfTheTarget: false)
                .IsSuccess
        );
        Assert.True(
            bottle
                .Change(new BottleChanges { Finished = true }, movedByAMemberOfTheTarget: false)
                .IsSuccess
        );
        Assert.True(bottle.IsFinished);
    }

    private static Bottle Added(BottleDraft draft) =>
        Bottle
            .Add(new CabinetId(Guid.NewGuid()), addedByAMember: true, draft, storedPhotos: [])
            .Match(added => added, error => throw new InvalidOperationException(error.Code));
}
