namespace AmberRow.Infrastructure.Menus.Printing;

using AmberRow.Application.Menus;
using AmberRow.Domain;
using QuestPDF.Drawing.Exceptions;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

internal static class MenuPageLayout
{
    private const float PhotoAreaHeight = 290;

    public static void Compose(PageDescriptor page, MenuPage menuPage) =>
        page.Content()
            .Column(column =>
            {
                column
                    .Item()
                    .Height(PhotoAreaHeight)
                    .Layers(layers =>
                    {
                        layers.Layer().Svg(size => PrintTokens.Glow(size.Width, size.Height));
                        layers
                            .Layer()
                            .AlignBottom()
                            .PaddingHorizontal(70)
                            .LineHorizontal(2)
                            .LineColor(PrintTokens.Gold);
                        layers
                            .PrimaryLayer()
                            .PaddingTop(30)
                            .PaddingHorizontal(40)
                            .PaddingBottom(8)
                            .Element(area => Photo(area, menuPage.Photo));
                    });
                column
                    .Item()
                    .Extend()
                    .PaddingTop(14)
                    .PaddingHorizontal(34)
                    .PaddingBottom(30)
                    .ScaleToFit()
                    .Column(text => Describe(text, menuPage.Bottle));
            });

    private static void Photo(IContainer area, Photo? photo)
    {
        if (photo is null || DrawablePhoto(photo) is not { } image)
        {
            return;
        }

        area.AlignCenter().AlignBottom().Image(image).FitArea();
    }

    private static Image? DrawablePhoto(Photo photo)
    {
        try
        {
            return Image.FromBinaryData(photo.Bytes.ToArray());
        }
        catch (DocumentComposeException)
        {
            return null;
        }
    }

    private static void Describe(ColumnDescriptor text, MenuBottle bottle)
    {
        text.Item()
            .AlignCenter()
            .Text(PrintTexts.KindOf(bottle).ToUpperInvariant())
            .Style(PrintStyles.Kicker);
        text.Item().PaddingTop(4).AlignCenter().Text(bottle.Name).Style(PrintStyles.BottleName);
        if (bottle.Producer is { } producer)
        {
            text.Item().PaddingTop(1).AlignCenter().Text(producer).Style(PrintStyles.Producer);
        }

        if (PrintTexts.FactsOf(bottle) is { Length: > 0 } facts)
        {
            text.Item()
                .PaddingTop(8)
                .AlignCenter()
                .Text(facts.ToUpperInvariant())
                .Style(PrintStyles.Facts);
        }

        if (bottle.Description is { } description)
        {
            text.Item()
                .PaddingTop(8)
                .Text(description)
                .Style(PrintStyles.Description)
                .AlignCenter();
        }

        var tasting = new[]
        {
            (PrintTexts.Nose, bottle.Nose),
            (PrintTexts.Palate, bottle.Palate),
            (PrintTexts.Finish, bottle.Finish),
        }.Where(note => note.Item2 is not null);
        text.Item()
            .PaddingTop(8)
            .Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.ConstantColumn(62);
                    columns.RelativeColumn();
                });
                foreach (var (label, note) in tasting)
                {
                    table
                        .Cell()
                        .PaddingTop(3)
                        .Text(label.ToUpperInvariant())
                        .Style(PrintStyles.TastingLabel);
                    table.Cell().PaddingBottom(2).Text(note).Style(PrintStyles.TastingNote);
                }
            });
    }
}
