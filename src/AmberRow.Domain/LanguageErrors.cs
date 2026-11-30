namespace AmberRow.Domain;

public static class LanguageErrors
{
    public static Error TagInvalid => new("languages.tag-invalid", ErrorKind.Invalid);
}
