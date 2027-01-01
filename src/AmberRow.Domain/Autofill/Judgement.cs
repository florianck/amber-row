namespace AmberRow.Domain.Autofill;

/// <param name="Field">The judged field.</param>
/// <param name="Speakers">Who speaks, by the index of the quote.</param>
/// <param name="Parts">By the index of the part, the indexes of the quotes that say it.</param>
public sealed record Judgement(
    LookupField Field,
    IReadOnlyList<SpeakerKind> Speakers,
    IReadOnlyList<IReadOnlyList<int>> Parts
);
