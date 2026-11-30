namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class BottleTests
{
    private static readonly OwnerId Florian = new(Guid.NewGuid());
    private static readonly OwnerId Niko = new(Guid.NewGuid());

    private static readonly BottleDraft Cointreau = new()
    {
        Name = "Cointreau",
        SpiritCategory = SpiritCategory.Liqueur,
    };

    [Fact]
    public void A_new_Bottle_is_neither_Off_menu_nor_Finished_and_so_on_the_Menu()
    {
        var bottle = Bottle
            .Add(Florian, new CabinetId(Guid.NewGuid()), Florian, Cointreau, photoIsStored: false)
            .Match(added => added, error => throw new InvalidOperationException(error.Code));

        Assert.False(bottle.IsOffMenu);
        Assert.False(bottle.IsFinished);
        Assert.True(bottle.IsOnMenu);
    }

    [Fact]
    public void A_Bottle_goes_only_into_a_Cabinet_of_its_Owner() =>
        Assert.Equal(
            BottlesErrors.CabinetNotFound,
            Bottle
                .Add(Florian, new CabinetId(Guid.NewGuid()), Niko, Cointreau, photoIsStored: false)
                .Match(added => throw new InvalidOperationException(added.Name), error => error)
        );
}
