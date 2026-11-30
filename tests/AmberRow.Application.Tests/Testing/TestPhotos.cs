namespace AmberRow.Application.Tests.Testing;

using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

public static class TestPhotos
{
    public static byte[] Jpeg(int width, int height) =>
        Document
            .Create(document =>
                document.Page(page =>
                {
                    page.Size(width, height, Unit.Point);
                    page.Content()
                        .Svg(
                            $"""
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">
                              <rect width="{width}" height="{height}" fill="#f1dcb9"/>
                              <rect x="{width / 3}" y="{height / 5}" width="{width
                                / 3}" height="{height * 3 / 4}" rx="{width / 12}" fill="#9a5a1c"/>
                            </svg>
                            """
                        );
                })
            )
            .GenerateImages(
                new ImageGenerationSettings { ImageFormat = ImageFormat.Jpeg, RasterDpi = 72 }
            )
            .Single();
}
