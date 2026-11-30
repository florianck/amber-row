namespace AmberRow.Domain;

public static class PhotoErrors
{
    public static Error UnsupportedFormat => new("photos.unsupported-format", ErrorKind.Invalid);

    public static Error TooLarge => new("photos.too-large", ErrorKind.Invalid);

    public static Error KeyInvalid => new("photos.key-invalid", ErrorKind.Invalid);
}
