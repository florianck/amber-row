namespace AmberRow.Infrastructure.Auth;

using Microsoft.AspNetCore.Identity;

internal sealed class OwnerAccount : IdentityUser<Guid>
{
    public required string RecoveryCodeHash { get; set; }
}
