namespace AmberRow.Domain.Tests.Menus;

using AmberRow.Domain.Menus;

public sealed class MenusErrorTests
{
    [Fact]
    public void An_unknown_Menu_keeps_the_code_the_client_translates_and_its_kind() =>
        Assert.Equal(new Error("menus.not-found", ErrorKind.NotFound), MenusErrors.NotFound);

    [Fact]
    public void A_Menu_Page_that_is_not_on_the_Menu_keeps_its_code_and_kind() =>
        Assert.Equal(
            new Error("menus.menu-page-not-found", ErrorKind.NotFound),
            MenusErrors.MenuPageNotFound
        );
}
