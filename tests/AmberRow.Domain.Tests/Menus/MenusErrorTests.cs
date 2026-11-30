namespace AmberRow.Domain.Tests.Menus;

using AmberRow.Domain.Menus;

public sealed class MenusErrorTests
{
    [Fact]
    public void An_unknown_Menu_keeps_the_code_the_client_translates_and_its_kind() =>
        Assert.Equal(new Error("menus.not-found", ErrorKind.NotFound), MenusErrors.NotFound);
}
