namespace AmberRow.Domain.Autofill;

/// <param name="Field">The field the researcher fills.</param>
/// <param name="Value">Null for <see cref="LookupField.AgeInYears"/> says that there is no age statement.</param>
/// <param name="Evidence">The quotes that shall prove the value.</param>
public sealed record Claim(LookupField Field, string? Value, IReadOnlyList<Evidence> Evidence);
