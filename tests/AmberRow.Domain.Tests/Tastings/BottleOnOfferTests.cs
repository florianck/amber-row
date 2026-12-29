namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;

public sealed class BottleOnOfferTests
{
    [Theory]
    [InlineData(SpiritCategory.Whisky, false, false, true, true)]
    [InlineData(SpiritCategory.Whisky, false, true, true, false)]
    [InlineData(SpiritCategory.Whisky, true, false, false, false)]
    [InlineData(SpiritCategory.Rum, false, false, false, false)]
    public void Only_an_unfinished_Whisky_is_poured_and_only_one_on_the_Menu_is_suggested(
        SpiritCategory category,
        bool finished,
        bool offMenu,
        bool byHand,
        bool suggested
    )
    {
        var bottle = Offered.Whisky("Talisker") with
        {
            SpiritCategory = category,
            IsFinished = finished,
            IsOffMenu = offMenu,
        };

        Assert.Equal(byHand, bottle.MayBeChosenByHand);
        Assert.Equal(suggested, bottle.IsSuitableForASuggestion);
    }
}
