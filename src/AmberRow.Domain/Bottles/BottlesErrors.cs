namespace AmberRow.Domain.Bottles;

public static class BottlesErrors
{
    public static readonly Error NameRequired = new("bottles.name-required", ErrorKind.Invalid);

    public static readonly Error NameTooLong = new("bottles.name-too-long", ErrorKind.Invalid);

    public static readonly Error SpiritCategoryRequired = new(
        "bottles.spirit-category-required",
        ErrorKind.Invalid
    );

    public static readonly Error ProducerTooLong = new(
        "bottles.producer-too-long",
        ErrorKind.Invalid
    );

    public static readonly Error StyleTooLong = new("bottles.style-too-long", ErrorKind.Invalid);

    public static readonly Error CountryUnknown = new("bottles.country-unknown", ErrorKind.Invalid);

    public static readonly Error RegionTooLong = new("bottles.region-too-long", ErrorKind.Invalid);

    public static readonly Error AgeInvalid = new("bottles.age-invalid", ErrorKind.Invalid);

    public static readonly Error AlcoholInvalid = new("bottles.alcohol-invalid", ErrorKind.Invalid);

    public static readonly Error VolumeInvalid = new("bottles.volume-invalid", ErrorKind.Invalid);

    public static readonly Error NoteTooLong = new("bottles.note-too-long", ErrorKind.Invalid);

    public static readonly Error TextTooLong = new("bottles.text-too-long", ErrorKind.Invalid);

    public static readonly Error LanguageInvalid = new(
        "bottles.language-invalid",
        ErrorKind.Invalid
    );

    public static readonly Error LanguageRepeated = new(
        "bottles.language-repeated",
        ErrorKind.Invalid
    );

    public static readonly Error CabinetNotFound = new(
        "bottles.cabinet-not-found",
        ErrorKind.NotFound
    );

    public static readonly Error NotFound = new("bottles.not-found", ErrorKind.NotFound);
}
