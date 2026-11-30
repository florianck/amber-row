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
            cabinet.ComplexProperty(
                stored => stored.Name,
                name =>
                    name.Property(value => value.Value)
                        .HasColumnName("name")
                        .HasMaxLength(CabinetName.MaximumLength)
            );
            cabinet.HasQueryFilter(OwnerColumns.OwnershipFilter, ownedBySignedInOwner);
        });
}
