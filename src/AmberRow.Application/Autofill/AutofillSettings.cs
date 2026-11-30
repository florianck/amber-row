namespace AmberRow.Application.Autofill;

public sealed record AutofillSettings(int Allowance = AutofillSettings.DefaultAllowance)
{
    public const int DefaultAllowance = 30;
}
