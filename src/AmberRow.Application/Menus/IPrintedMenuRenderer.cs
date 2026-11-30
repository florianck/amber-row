namespace AmberRow.Application.Menus;

public interface IPrintedMenuRenderer
{
    ReadOnlyMemory<byte> Render(PrintedMenu printedMenu);
}
