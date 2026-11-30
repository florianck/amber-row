namespace AmberRow.Application.Autofill;

using AmberRow.Domain.Autofill;

public sealed record RemainingAllowance(int Remaining, int Allowance, AutofillMonth Month);
