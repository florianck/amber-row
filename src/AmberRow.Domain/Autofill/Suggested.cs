namespace AmberRow.Domain.Autofill;

public sealed record Suggested<T>(T Value, FieldSource Source, string? Quote = null)
    where T : notnull;
