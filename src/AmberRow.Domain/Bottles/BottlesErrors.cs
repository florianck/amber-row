namespace AmberRow.Domain.Bottles;

public static class BottlesErrors
{
    public static Error NameRequired => new("bottles.name-required", ErrorKind.Invalid);

    public static Error NameTooLong => new("bottles.name-too-long", ErrorKind.Invalid);

    public static Error SpiritCategoryRequired =>
        new("bottles.spirit-category-required", ErrorKind.Invalid);

    public static Error ProducerTooLong => new("bottles.producer-too-long", ErrorKind.Invalid);

    public static Error StyleTooLong => new("bottles.style-too-long", ErrorKind.Invalid);

    public static Error CountryUnknown => new("bottles.country-unknown", ErrorKind.Invalid);

    public static Error RegionTooLong => new("bottles.region-too-long", ErrorKind.Invalid);

    public static Error AgeInvalid => new("bottles.age-invalid", ErrorKind.Invalid);

    public static Error AlcoholInvalid => new("bottles.alcohol-invalid", ErrorKind.Invalid);

    public static Error VolumeInvalid => new("bottles.volume-invalid", ErrorKind.Invalid);

    public static Error NoteTooLong => new("bottles.note-too-long", ErrorKind.Invalid);

    public static Error StockInvalid => new("bottles.stock-invalid", ErrorKind.Invalid);

    public static Error NoNextBottle => new("bottles.no-next-bottle", ErrorKind.Conflict);

    public static Error NextBottleLeft => new("bottles.next-bottle-left", ErrorKind.Conflict);

    public static Error TooManyPhotos => new("bottles.too-many-photos", ErrorKind.Invalid);

    public static Error ReceiptsTooLarge => new("bottles.receipts-too-large", ErrorKind.Invalid);

    public static Error TextTooLong => new("bottles.text-too-long", ErrorKind.Invalid);

    public static Error LanguageRepeated => new("bottles.language-repeated", ErrorKind.Invalid);

    public static Error CabinetNotFound => new("bottles.cabinet-not-found", ErrorKind.NotFound);

    public static Error NotFound => new("bottles.not-found", ErrorKind.NotFound);
}
