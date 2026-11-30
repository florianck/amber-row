namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Domain.Auth;
using AmberRow.Infrastructure.Auth;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

internal sealed class AmberRowDbContext(DbContextOptions<AmberRowDbContext> options)
    : IdentityUserContext<OwnerAccount, Guid>(options),
        IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public DbSet<Invitation> Invitations => Set<Invitation>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.MapOwnerAccounts();
        builder.MapInvitations();
    }
}
