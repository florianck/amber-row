namespace AmberRow.Domain.Autofill;

public sealed record QuoteToJudge(
    string Address,
    string Host,
    string Title,
    string Heading,
    string Before,
    string Quote,
    string After
);
