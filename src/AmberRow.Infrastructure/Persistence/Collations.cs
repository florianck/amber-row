namespace AmberRow.Infrastructure.Persistence;

internal static class Collations
{
    // ICU's root collation orders names as people read them: case and accents do not split "lagavulin" from "Laphroaig".
    public const string ReadingOrder = "und-x-icu";
}
