namespace AmberRow.Infrastructure.Auth;

using AmberRow.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

internal static class OwnerAccountsModel
{
    private const string OwnersTable = "owners";

    public static void MapOwnerAccounts(this ModelBuilder model)
    {
        model.Entity<OwnerAccount>(owner =>
        {
            owner.ToTable(OwnersTable);
            owner
                .HasIndex(account => account.NormalizedUserName)
                .HasDatabaseName("ix_owners_normalized_user_name");
            owner.Ignore(account => account.Email);
            owner.Ignore(account => account.NormalizedEmail);
            owner.Ignore(account => account.EmailConfirmed);
            owner.Ignore(account => account.PhoneNumber);
            owner.Ignore(account => account.PhoneNumberConfirmed);
            owner.Ignore(account => account.TwoFactorEnabled);
            owner.Ignore(account => account.LockoutEnd);
            owner.Ignore(account => account.LockoutEnabled);
            owner.Ignore(account => account.AccessFailedCount);
        });
        model.Entity<IdentityUserLogin<Guid>>().ToTable("owner_logins");
        model.Entity<IdentityUserClaim<Guid>>().ToTable("owner_claims");
        model.Entity<IdentityUserToken<Guid>>().ToTable("owner_tokens");
    }

    // An exclusive lock lets the check that no Owner exists and the insert run as one step,
    // so two registrations with the bootstrap code cannot both see an empty table.
    public static Task LockAgainstConcurrentRegistrations(
        AmberRowDbContext db,
        CancellationToken cancellationToken
    ) =>
        db.Database.ExecuteSqlRawAsync(
            $"LOCK TABLE {OwnersTable} IN EXCLUSIVE MODE",
            cancellationToken
        );

    // FOR UPDATE makes concurrent resets with the same recovery code wait for each other,
    // so the code that the first one replaced no longer admits the second.
    public static Task<OwnerAccount?> LockOwnerNamed(
        AmberRowDbContext db,
        string normalizedUserName,
        CancellationToken cancellationToken
    ) =>
        db
            .Users.FromSql(
                $"SELECT * FROM owners WHERE normalized_user_name = {normalizedUserName} FOR UPDATE"
            )
            .SingleOrDefaultAsync(cancellationToken);

    public static Task<OwnerAccount?> LockOwner(
        AmberRowDbContext db,
        Guid id,
        CancellationToken cancellationToken
    ) =>
        db
            .Users.FromSql($"SELECT * FROM owners WHERE id = {id} FOR UPDATE")
            .SingleOrDefaultAsync(cancellationToken);
}
