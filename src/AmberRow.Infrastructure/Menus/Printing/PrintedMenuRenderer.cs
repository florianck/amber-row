namespace AmberRow.Infrastructure.Menus.Printing;

using AmberRow.Application.Menus;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;

internal sealed class PrintedMenuRenderer(Func<PrintedMenu, IDocument> compose)
    : IPrintedMenuRenderer
{
    public ReadOnlyMemory<byte> Render(PrintedMenu printedMenu) =>
        compose(printedMenu).GeneratePdf();
}
