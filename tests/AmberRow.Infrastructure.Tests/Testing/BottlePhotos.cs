namespace AmberRow.Infrastructure.Tests.Testing;

using System.Buffers.Binary;
using AmberRow.Domain;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

// A phone photo of a bottle, as the browser uploads it: up to 2,000 px on the long side, with sensor noise that JPEG cannot squeeze away.
public static class BottlePhotos
{
    public static Photo Portrait(int width = 1500, int height = 2000, int seed = 1) =>
        Photo
            .Of(Jpeg(Bitmap(width, height, seed), width, height))
            .Match(
                photo => photo,
                refused =>
                    throw new InvalidOperationException($"The test photo is refused: {refused}.")
            );

    private static byte[] Jpeg(byte[] bitmap, int width, int height) =>
        Document
            .Create(document =>
                document.Page(page =>
                {
                    page.Size(width, height, Unit.Point);
                    page.Content().Image(bitmap).FitArea();
                })
            )
            .GenerateImages(
                new ImageGenerationSettings
                {
                    ImageFormat = ImageFormat.Jpeg,
                    ImageCompressionQuality = ImageCompressionQuality.High,
                    RasterDpi = 72,
                }
            )
            .Single();

    // A 24-bit BMP (Microsoft's BITMAPINFOHEADER layout): rows bottom-up, each padded to four bytes.
    private static byte[] Bitmap(int width, int height, int seed)
    {
        const int headerSize = 54;
        var rowSize = ((width * 3) + 3) & ~3;
        var bitmap = new byte[headerSize + (rowSize * height)];
        "BM"u8.CopyTo(bitmap);
        BinaryPrimitives.WriteInt32LittleEndian(bitmap.AsSpan(2), bitmap.Length);
        BinaryPrimitives.WriteInt32LittleEndian(bitmap.AsSpan(10), headerSize);
        BinaryPrimitives.WriteInt32LittleEndian(bitmap.AsSpan(14), 40);
        BinaryPrimitives.WriteInt32LittleEndian(bitmap.AsSpan(18), width);
        BinaryPrimitives.WriteInt32LittleEndian(bitmap.AsSpan(22), height);
        BinaryPrimitives.WriteInt16LittleEndian(bitmap.AsSpan(26), 1);
        BinaryPrimitives.WriteInt16LittleEndian(bitmap.AsSpan(28), 24);
        for (var y = 0; y < height; y++)
        {
            for (var x = 0; x < width; x++)
            {
                var inBottle = Math.Abs(x - (width / 2)) < width / 6 && y < height * 3 / 4;
                var noise =
                    (int)((uint)((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) % 25) - 12;
                var shade = y * 60 / height;
                var (red, green, blue) = inBottle
                    ? (154 - shade, 90 - (shade / 2), 28)
                    : (241 - shade, 220 - shade, 185 - shade);
                var pixel = headerSize + (y * rowSize) + (x * 3);
                bitmap[pixel] = Channel(blue + noise);
                bitmap[pixel + 1] = Channel(green + noise);
                bitmap[pixel + 2] = Channel(red + noise);
            }
        }

        return bitmap;
    }

    private static byte Channel(int value) => (byte)Math.Clamp(value, 0, 255);
}
