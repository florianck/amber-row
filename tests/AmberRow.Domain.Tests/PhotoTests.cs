namespace AmberRow.Domain.Tests;

using AmberRow.Domain;
using AmberRow.Domain.Tests.Testing;

public sealed class PhotoTests
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0];

    public static TheoryData<string, byte[]> Accepted =>
        new()
        {
            { "image/jpeg", Jpeg },
            { "image/png", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00] },
            { "image/webp", "RIFF$\u0000\u0000\u0000WEBPVP8 "u8.ToArray() },
        };

    public static TheoryData<string, byte[]> Refused =>
        new()
        {
            { "empty", [] },
            { "GIF", "GIF89a\u0001\u0000\u0001\u0000"u8.ToArray() },
            { "PDF", "%PDF-1.7\n"u8.ToArray() },
            { "text", "Metaxa 12 Stars"u8.ToArray() },
            { "JPEG cut short", [0xFF, 0xD8] },
            { "PNG cut short", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A] },
            { "RIFF that is no WebP", "RIFF$\u0000\u0000\u0000WAVEfmt "u8.ToArray() },
            { "WebP cut short", "RIFF$\u0000\u0000\u0000WEB"u8.ToArray() },
        };

    [Theory]
    [MemberData(nameof(Accepted))]
    public void A_JPEG_PNG_or_WebP_is_recognised_by_its_first_bytes(string mediaType, byte[] upload)
    {
        var photo = Photo.Of(upload).Succeeded();

        Assert.Equal(mediaType, photo.MediaType);
        Assert.Equal(upload, photo.Bytes.ToArray());
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public void Anything_but_a_JPEG_PNG_or_WebP_is_refused(string kind, byte[] upload)
    {
        Assert.NotEmpty(kind);
        Assert.Equal(PhotoErrors.UnsupportedFormat, Photo.Of(upload).Failed());
    }

    [Fact]
    public void A_photo_has_up_to_four_megabytes_and_a_larger_one_is_refused()
    {
        var largest = new byte[4 * 1024 * 1024];
        Jpeg.CopyTo(largest, 0);
        var tooLarge = new byte[largest.Length + 1];
        Jpeg.CopyTo(tooLarge, 0);

        Assert.Equal(largest.Length, Photo.Of(largest).Succeeded().Bytes.Length);
        Assert.Equal(PhotoErrors.TooLarge, Photo.Of(tooLarge).Failed());
    }
}
