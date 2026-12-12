namespace AmberRow.Infrastructure.Cabinets;

using System.Linq.Expressions;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

internal static class CabinetsModel
{
    public const string Table = "cabinets";
    public const string MembersTable = "cabinet_members";

    public static void MapCabinets(
        this ModelBuilder model,
        Expression<Func<Cabinet, bool>> sharedWithSignedInOwner
    ) =>
        model.Entity<Cabinet>(cabinet =>
        {
            cabinet.ToTable(Table);
            cabinet.HasKey(stored => stored.Id);
            cabinet
                .Property(stored => stored.Id)
                .HasConversion(id => id.Value, value => new CabinetId(value))
                .ValueGeneratedNever();
            cabinet
                .Property(stored => stored.Name)
                .HasConversion(name => name.Value, value => StoredName(value))
                .HasMaxLength(CabinetName.MaximumLength);
            cabinet.OwnsMany(stored => stored.Members, MapMembers);
            cabinet.Ignore(stored => stored.IsDeleted);
            cabinet.Ignore(stored => stored.DomainEvents);
            cabinet.HasQueryFilter(OwnerColumns.MembershipFilter, sharedWithSignedInOwner);
        });

    private static void MapMembers(OwnedNavigationBuilder<Cabinet, Member> members)
    {
        members.ToTable(MembersTable);
        members.WithOwner().HasForeignKey("cabinet_id");
        members
            .Property(member => member.Owner)
            .HasConversion(OwnerColumns.OwnerIdConverter)
            .HasColumnName("owner_id");
        members.HasKey("cabinet_id", nameof(Member.Owner));
        members.HasIndex(member => member.Owner);
    }

    private static CabinetName StoredName(string value) =>
        CabinetName
            .Create(value)
            .Match(
                name => name,
                invalid =>
                    throw new InvalidOperationException(
                        $"A stored Cabinet name breaks the rule {invalid.Code}."
                    )
            );
}
