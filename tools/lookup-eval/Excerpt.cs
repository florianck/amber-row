namespace AmberRow.LookupEval;

internal sealed record Excerpt(
    string Id,
    bool Accept,
    IReadOnlyList<string> Kinds,
    string Field,
    string Value,
    string Url,
    string Title,
    string Quote,
    string Text
);
