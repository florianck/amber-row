namespace AmberRow.Application.Auth;

public sealed record FirstOwnerRegistration(string Username, string Password, string BootstrapCode)
{
    public override string ToString() =>
        $"{nameof(FirstOwnerRegistration)} {{ Username = {Username} }}";
}
