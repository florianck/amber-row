namespace AmberRow.Infrastructure.Tests.Menus;

using AmberRow.Application.Menus;
using AmberRow.Infrastructure.Tests.Testing;
using static AmberRow.Infrastructure.Tests.Testing.PrintedMenus;

// Rasterised pages may differ between operating systems and CPUs, so CI renders these in one pinned Linux container only.
[Trait("Rendering", "Snapshots")]
public sealed class PrintedMenuSnapshotTests : IDisposable
{
    private readonly PrintedMenuRendering rendering = new();

    [Fact]
    public void The_Cover_Page_names_the_Cabinet_beside_the_QR_code_to_its_Menu() =>
        PageSnapshots.MatchTheApprovedPages(
            rendering.Document(PrintedMenu.CoverPageOnly(CoverOf(rendering)))
        );

    [Fact]
    public void A_Menu_Page_shows_the_Bottle_under_its_photo() =>
        PageSnapshots.MatchTheApprovedPages(
            rendering.Document(
                PrintedMenu.MenuPageOnly(PageOf(Metaxa, BottlePhotos.Portrait(600, 800)))
            )
        );

    [Fact]
    public void A_name_beyond_the_design_typefaces_prints_through_the_fallback_fonts() =>
        PageSnapshots.MatchTheApprovedPages(
            rendering.Document(PrintedMenu.MenuPageOnly(PageOf(Named("Ούζο 🥃 山崎 響", 1))))
        );

    public void Dispose() => rendering.Dispose();
}
