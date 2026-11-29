namespace AmberRow.Domain;

public sealed record Error(string Code, ErrorKind Kind);
