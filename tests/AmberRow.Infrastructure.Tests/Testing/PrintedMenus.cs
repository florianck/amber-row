namespace AmberRow.Infrastructure.Tests.Testing;

using AmberRow.Application.Menus;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;

public static class PrintedMenus
{
    public static readonly Guid Cabinet = new("5d0f6c2e-7c1b-4d0e-9a51-2b1f8f0e4a77");

    public static MenuBottle Metaxa =>
        new()
        {
            Id = new BottleId(new Guid("0b7e3a52-9a8f-4f39-8f0e-6c3a1d2b4e10")),
            Name = "Metaxa 12 Stars",
            Producer = "Metaxa",
            SpiritCategory = SpiritCategory.BrandyAndCognac,
            Style = "Amber Spirit",
            Country = "GR",
            Region = "Attika",
            AgeInYears = 12,
            AlcoholByVolume = 40.5m,
            VolumeInMillilitres = 700,
            Description =
                "Griechischer Brandy, im Eichenfass gereift und mit Muskatwein aus Samos vermählt. Weich, rund und warm.",
            Nose = "Rosinen, Orangenschale, ein Hauch Rosenblätter",
            Palate = "Honig, Karamell und getrocknete Feigen",
            Finish = "Lang, warm, mit sanfter Würze",
        };

    public static MenuBottle Named(string name, int number) =>
        Metaxa with
        {
            Id = new BottleId(new Guid($"00000000-0000-4000-8000-{number:D12}")),
            Name = name,
        };

    public static CoverPage CoverOf(
        PrintedMenuRendering rendering,
        string cabinetName = "Zuhause"
    ) => new(cabinetName, rendering.LinkTo(Cabinet));

    public static MenuPage PageOf(MenuBottle bottle, Photo? photo = null) => new(bottle, photo);
}
