namespace AmberRow.Domain.Bottles;

internal static class Typed
{
    public static string? Text(string? typed) =>
        string.IsNullOrWhiteSpace(typed) ? null : typed.Trim();

    public static bool IsLongerThan(string? text, int maximumLength) =>
        text?.Length > maximumLength;
}
