namespace AmberRow.Api.Auth;

internal sealed record NewRecoveryCode(string RecoveryCode)
{
    public override string ToString() => $"{nameof(NewRecoveryCode)} {{ }}";
}
