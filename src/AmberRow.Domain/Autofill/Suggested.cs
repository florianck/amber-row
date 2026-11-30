namespace AmberRow.Domain.Autofill;

public sealed record Suggested<T>(T Value, FieldSource Source)
    where T : notnull;
