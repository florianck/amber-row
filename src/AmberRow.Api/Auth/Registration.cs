namespace AmberRow.Api.Auth;

internal sealed record Registration(Owner Owner, string RecoveryCode)
{
    public override string ToString() => $"{nameof(Registration)} {{ Owner = {Owner} }}";
}
