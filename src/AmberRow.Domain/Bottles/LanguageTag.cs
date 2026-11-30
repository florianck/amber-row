namespace AmberRow.Domain.Bottles;

// A BCP 47 tag such as "de" or "de-AT"; only its shape is checked, not the IANA registry.
public sealed record LanguageTag
{
    public static readonly LanguageTag SourceLanguage = new("de");

    private LanguageTag(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public LanguageTag Primary => new(Value.Split('-')[0]);

    public static Result<LanguageTag> Create(string typed)
    {
        var subtags = typed.Trim().Split('-');
        return IsLanguage(subtags[0]) && subtags.Skip(1).All(IsSubtag)
            ? new LanguageTag(string.Join('-', subtags.Select(Normalised)))
            : BottlesErrors.LanguageInvalid;
    }

    private static bool IsLanguage(string subtag) =>
        subtag.Length is 2 or 3 && subtag.All(char.IsAsciiLetter);

    private static bool IsSubtag(string subtag) =>
        subtag.Length is >= 2 and <= 8 && subtag.All(char.IsAsciiLetterOrDigit);

    private static string Normalised(string subtag, int position) =>
        (position, subtag.Length) switch
        {
            (0, _) => Lower(subtag),
            (_, 2) => subtag.ToUpperInvariant(),
            (_, 4) => char.ToUpperInvariant(subtag[0]) + Lower(subtag[1..]),
            _ => Lower(subtag),
        };

    private static string Lower(string subtag) =>
        string.Concat(subtag.Select(char.ToLowerInvariant));
}
