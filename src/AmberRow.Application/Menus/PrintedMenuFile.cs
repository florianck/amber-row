namespace AmberRow.Application.Menus;

public sealed record PrintedMenuFile(string Title, ReadOnlyMemory<byte> Pdf);
