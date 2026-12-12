namespace AmberRow.Domain;

public sealed class Photo
{
    public const int MaximumBytes = 4 * 1024 * 1024;

    public const int MaximumPerBottle = 3;

    private Photo(ReadOnlyMemory<byte> bytes, string mediaType)
    {
        Bytes = bytes;
        MediaType = mediaType;
    }

    public ReadOnlyMemory<byte> Bytes { get; }

    public string MediaType { get; }

    public static Result<Photo> Of(ReadOnlyMemory<byte> upload)
    {
        if (upload.Length > MaximumBytes)
        {
            return PhotoErrors.TooLarge;
        }

        var mediaType = MediaTypeOf(upload.Span);
        return mediaType is null ? PhotoErrors.UnsupportedFormat : new Photo(upload, mediaType);
    }

    // The magic bytes of each format's file signature: JPEG (ISO/IEC 10918-1), PNG (RFC 2083) and WebP (a RIFF container, RFC 9649).
    private static string? MediaTypeOf(ReadOnlySpan<byte> upload) =>
        upload switch
        {
            [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
            [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ..] => "image/png",
            [
                (byte)'R',
                (byte)'I',
                (byte)'F',
                (byte)'F',
                _,
                _,
                _,
                _,
                (byte)'W',
                (byte)'E',
                (byte)'B',
                (byte)'P',
                ..,
            ] => "image/webp",
            _ => null,
        };
}
