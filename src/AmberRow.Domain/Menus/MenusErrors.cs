namespace AmberRow.Domain.Menus;

public static class MenusErrors
{
    public static Error NotFound => new("menus.not-found", ErrorKind.NotFound);
}
