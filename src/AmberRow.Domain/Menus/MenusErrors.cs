namespace AmberRow.Domain.Menus;

public static class MenusErrors
{
    public static Error NotFound => new("menus.not-found", ErrorKind.NotFound);

    public static Error MenuPageNotFound => new("menus.menu-page-not-found", ErrorKind.NotFound);
}
