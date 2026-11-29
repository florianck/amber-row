namespace AmberRow.Application.Auth;

public sealed record Credentials(string Username, string Password)
{
    public override string ToString() => $"{nameof(Credentials)} {{ Username = {Username} }}";
}
