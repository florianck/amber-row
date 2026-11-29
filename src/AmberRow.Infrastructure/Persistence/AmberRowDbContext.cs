namespace AmberRow.Infrastructure.Persistence;

using AmberRow.Infrastructure.Auth;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

internal sealed class AmberRowDbContext(DbContextOptions<AmberRowDbContext> options)
    : IdentityUserContext<OwnerAccount, Guid>(options),
        IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.MapOwnerAccounts();
    }
}
