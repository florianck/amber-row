namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;

public sealed class BottlesErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { BottlesErrors.NameRequired, "bottles.name-required", ErrorKind.Invalid },
            { BottlesErrors.NameTooLong, "bottles.name-too-long", ErrorKind.Invalid },
            {
                BottlesErrors.SpiritCategoryRequired,
                "bottles.spirit-category-required",
                ErrorKind.Invalid
            },
            { BottlesErrors.ProducerTooLong, "bottles.producer-too-long", ErrorKind.Invalid },
            { BottlesErrors.StyleTooLong, "bottles.style-too-long", ErrorKind.Invalid },
            { BottlesErrors.CountryUnknown, "bottles.country-unknown", ErrorKind.Invalid },
            { BottlesErrors.RegionTooLong, "bottles.region-too-long", ErrorKind.Invalid },
            { BottlesErrors.AgeInvalid, "bottles.age-invalid", ErrorKind.Invalid },
            { BottlesErrors.AlcoholInvalid, "bottles.alcohol-invalid", ErrorKind.Invalid },
            { BottlesErrors.VolumeInvalid, "bottles.volume-invalid", ErrorKind.Invalid },
            { BottlesErrors.NoteTooLong, "bottles.note-too-long", ErrorKind.Invalid },
            { BottlesErrors.StockInvalid, "bottles.stock-invalid", ErrorKind.Invalid },
            { BottlesErrors.NoNextBottle, "bottles.no-next-bottle", ErrorKind.Conflict },
            { BottlesErrors.NextBottleLeft, "bottles.next-bottle-left", ErrorKind.Conflict },
            { BottlesErrors.TooManyPhotos, "bottles.too-many-photos", ErrorKind.Invalid },
            { BottlesErrors.ReceiptsTooLarge, "bottles.receipts-too-large", ErrorKind.Invalid },
            { BottlesErrors.TextTooLong, "bottles.text-too-long", ErrorKind.Invalid },
            { BottlesErrors.LanguageRepeated, "bottles.language-repeated", ErrorKind.Invalid },
            { BottlesErrors.CabinetNotFound, "bottles.cabinet-not-found", ErrorKind.NotFound },
            { BottlesErrors.NotFound, "bottles.not-found", ErrorKind.NotFound },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
