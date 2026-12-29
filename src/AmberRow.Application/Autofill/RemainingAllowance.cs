namespace AmberRow.Application.Autofill;

using AmberRow.Domain;

public sealed record RemainingAllowance(int Remaining, int Allowance, CalendarMonth Month);
