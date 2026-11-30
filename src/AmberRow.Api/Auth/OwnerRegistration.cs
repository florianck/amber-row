namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain;

internal sealed record OwnerRegistration(
    string Username,
    string Password,
    string? BootstrapCode = null,
    string? InvitationToken = null
)
{
    public Task<Result<RegisteredOwner>> Submit(
        Application.Auth.Auth auth,
        CancellationToken cancellationToken
    ) =>
        InvitationToken is { } token
            ? auth.RegisterInvitedOwner(
                new InvitedOwnerRegistration(Username, Password, token),
                cancellationToken
            )
            : auth.RegisterFirstOwner(
                new FirstOwnerRegistration(Username, Password, BootstrapCode ?? ""),
                cancellationToken
            );

    public override string ToString() => $"{nameof(OwnerRegistration)} {{ Username = {Username} }}";
}
