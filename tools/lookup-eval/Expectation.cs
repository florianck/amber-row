namespace AmberRow.LookupEval;

using System.Globalization;
using System.Text;

internal static class Expectation
{
    public const string None = "none";

    private static readonly HashSet<string> Exact = new(StringComparer.Ordinal)
    {
        "country",
        "ageInYears",
        "alcoholByVolume",
    };

    public static bool Contradicts(string field, string value, IReadOnlyList<string> accepted) =>
        !accepted.Any(one =>
            Exact.Contains(field)
                ? string.Equals(one, value, StringComparison.OrdinalIgnoreCase)
                : Plain(value).Contains(Plain(one), StringComparison.Ordinal)
        );

    private static string Plain(string text)
    {
        var plain = new StringBuilder();
        foreach (var letter in text.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(letter) != UnicodeCategory.NonSpacingMark)
            {
                plain.Append(char.ToUpperInvariant(letter));
            }
        }

        return plain.ToString();
    }
}
