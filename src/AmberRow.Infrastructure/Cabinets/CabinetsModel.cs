namespace AmberRow.Infrastructure.Cabinets;

using System.Linq.Expressions;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal static class CabinetsModel
{
    public const string Table = "cabinets";

    public static void MapCabinets(
        this ModelBuilder model,
        Expression<Func<Cabinet, bool>> ownedBySignedInOwner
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
                .Property(stored => stored.Owner)
                .HasConversion(OwnerColumns.OwnerIdConverter)
                .HasColumnName("owner_id");
            cabinet.HasIndex(stored => stored.Owner);
            cabinet
                .Property(stored => stored.Name)
                .HasConversion(name => name.Value, value => StoredName(value))
                .HasMaxLength(CabinetName.MaximumLength);
            cabinet.Ignore(stored => stored.DomainEvents);
            cabinet.HasQueryFilter(OwnerColumns.OwnershipFilter, ownedBySignedInOwner);
        });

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
