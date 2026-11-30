namespace AmberRow.Application.Menus;

public sealed record PrintedMenu(CoverPage? Cover, IReadOnlyList<MenuPage> Pages)
{
    public static PrintedMenu Whole(CoverPage cover, IReadOnlyList<MenuPage> pages) =>
        new(cover, pages);

    public static PrintedMenu CoverPageOnly(CoverPage cover) => new(cover, []);

    public static PrintedMenu MenuPageOnly(MenuPage page) => new(Cover: null, [page]);
}
