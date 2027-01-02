namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class LookupOwnStrengthTests
{
    [Theory]
    [InlineData("Distilled to 72% vol in copper pot stills.")]
    [InlineData("The spirit comes off the still at 72% vol.")]
    [InlineData("Distillation strength: 72% vol")]
    [InlineData("New make at 68 % vol is filled into oak.")]
    [InlineData("Filled into casks at 63.5% ABV.")]
    [InlineData("Cask entry strength of 63.5% vol")]
    [InlineData("It goes into the barrel at 62.5% abv.")]
    [InlineData("Matured in sherry fortified to 18% vol seasoned casks.")]
    [InlineData("The cask held sherry with 18 % vol before.")]
    [InlineData("Mash bill: 51% corn, 39% rye.")]
    [InlineData("A blend of 60 % malted barley and grain.")]
    [InlineData("Matured in 40% ex-bourbon casks and 60% sherry casks.")]
    [InlineData("Use code WINTER for 20% off")]
    [InlineData("Jetzt 20 % günstiger")]
    [InlineData("Sie sparen 30%")]
    [InlineData("Jetzt -20% auf alles")]
    [InlineData("Gebrannt auf 72 % vol in der Kupferbrennblase.")]
    [InlineData("Destilliert auf rund 72 Vol.-%, danach ins Holz.")]
    [InlineData("Brennstärke: 72 % vol")]
    [InlineData("Der Rohbrand hat 68 % vol.")]
    [InlineData("Mit 63,5 % vol ins Fass gefüllt.")]
    [InlineData("Fassfüllstärke 63,5 % vol")]
    [InlineData("Das Fass enthielt zuvor Sherry mit 18 % vol.")]
    [InlineData("Maischebill: 51 % Mais, 39 % Roggen.")]
    public void A_percentage_that_is_not_the_Bottles_strength_keeps_the_page(string line) =>
        Assert.True(Nose($"# Birkenthal 10\nBirkenthal 10: {line}\nNose: honey").IsProven());

    [Theory]
    [InlineData("ABV 40%")]
    [InlineData("40% vol")]
    [InlineData("Distilled on Islay, 40% ABV")]
    [InlineData("Distilled in 1998 and bottled at 40% vol")]
    [InlineData("Pot still single malt, 40 % vol")]
    [InlineData("40% vol Sherry Cask")]
    [InlineData("Sherry cask finish, 40% vol")]
    [InlineData("Filled into casks at 63.5%, bottled at 40% vol.")]
    [InlineData("Mash bill: 51% corn. Alc. 40% vol")]
    [InlineData("Destilliert in Bayern, 40 % vol")]
    [InlineData("Im Sherryfass gereift, Alkoholgehalt: 40 %")]
    [InlineData("Brennerei Birkenthal, Trinkstärke 40 % vol")]
    [InlineData("Gebrannt auf 72 % vol, abgefüllt mit 40 % vol.")]
    [InlineData("Roggen Whisky 40% Vol.")]
    [InlineData("0,7 l - 40% vol")]
    public void A_true_other_strength_still_drops_the_page(string line) =>
        Assert.False(Nose($"# Birkenthal 10\nBirkenthal 10: {line}\nNose: honey").IsProven());

    private static Lookup Nose(string text) =>
        new()
        {
            Label = new("Birkenthal 10") { AlcoholByVolume = 46 },
            Field = LookupField.Nose,
            Value = "Honig",
            Quote = "Nose: honey",
            Speaker = SpeakerKind.Editorial,
            Text = text,
        };
}
