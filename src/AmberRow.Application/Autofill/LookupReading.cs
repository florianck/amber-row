namespace AmberRow.Application.Autofill;

public sealed record LookupReading(int Round, string Host) : LookupStep(Round);
