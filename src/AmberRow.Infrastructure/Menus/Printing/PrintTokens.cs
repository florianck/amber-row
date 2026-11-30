namespace AmberRow.Infrastructure.Menus.Printing;

internal static class PrintTokens
{
    public const string Paper = "#ffffff";
    public const string Ink = "#1c1712";
    public const string InkSoft = "#6e655b";
    public const string Caption = "#7a7065";
    public const string Gold = "#b07b33";
    public const string GoldSoft = "#73b07b33";
    public const string Brass = "#9a6a28";
    public const string GlowFrom = "#f3dfbf";
    public const string GlowTo = "#fbf6ee";

    public static string Glow(float width, float height) => $"""
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" preserveAspectRatio="none">
          <defs>
            <radialGradient id="glow" cx="50%" cy="100%" r="80%" gradientUnits="objectBoundingBox">
              <stop offset="0" stop-color="{GlowFrom}"/>
              <stop offset="0.7" stop-color="{GlowTo}"/>
              <stop offset="1" stop-color="{GlowTo}"/>
            </radialGradient>
          </defs>
          <rect width="{width}" height="{height}" fill="url(#glow)"/>
        </svg>
        """;
}
