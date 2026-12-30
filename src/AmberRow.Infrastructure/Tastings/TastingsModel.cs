namespace AmberRow.Infrastructure.Tastings;

using System.Linq.Expressions;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

internal static class TastingsModel
{
    public const string AllowancesTable = "tasting_allowances";

    public const string BudgetsTable = "tasting_budgets";

    public const string Table = "tastings";

    public const string DramsTable = "drams";

    private const int TraitMaximumLength = 20;

    public static void MapTastings(
        this ModelBuilder model,
        Expression<Func<Tasting, bool>> inACabinetSharedWithSignedInOwner
    ) =>
        model.Entity<Tasting>(tasting =>
        {
            tasting.ToTable(Table);
            tasting.HasKey(stored => stored.Id);
            tasting
                .Property(stored => stored.Id)
                .HasConversion(id => id.Value, value => new TastingId(value))
                .ValueGeneratedNever();
            tasting
                .Property(stored => stored.Cabinet)
                .HasConversion(id => id.Value, value => new CabinetId(value))
                .HasColumnName("cabinet_id");
            tasting.HasIndex(stored => stored.Cabinet);
            tasting.Property(stored => stored.Title).HasMaxLength(Tasting.TitleMaximumLength);
            tasting.Property(stored => stored.Thread).HasMaxLength(Tasting.ThreadMaximumLength);
            tasting.Property(stored => stored.CompletedAt);
            tasting
                .Property(stored => stored.Favourite)
                .HasConversion(DramConverter())
                .HasColumnName("favourite_dram_id");
            tasting.OwnsMany(stored => stored.Drams, MapDrams);
            tasting.HasQueryFilter(
                OwnerColumns.MembershipFilter,
                inACabinetSharedWithSignedInOwner
            );
        });

    private static void MapDrams(OwnedNavigationBuilder<Tasting, Dram> drams)
    {
        drams.ToTable(DramsTable);
        drams.WithOwner().HasForeignKey("tasting_id");
        drams.HasKey(stored => stored.Id);
        drams
            .Property(stored => stored.Id)
            .HasConversion(id => id.Value, value => new DramId(value))
            .ValueGeneratedNever();
        drams.Property(stored => stored.Position);
        drams
            .Property(stored => stored.Bottle)
            .HasConversion(BottleConverter())
            .HasColumnName("bottle_id");
        drams.HasIndex(stored => stored.Bottle);
        drams.Property(stored => stored.Name).HasMaxLength(Bottle.NameMaximumLength);
        drams.Property(stored => stored.Producer).HasMaxLength(Bottle.ProducerMaximumLength);
        drams.Property(stored => stored.Style).HasMaxLength(Bottle.StyleMaximumLength);
        drams.Property(stored => stored.Country).HasMaxLength(2);
        drams.Property(stored => stored.Region).HasMaxLength(Bottle.RegionMaximumLength);
        drams.Property(stored => stored.AgeInYears);
        drams.Property(stored => stored.AlcoholByVolume).HasPrecision(4, 1);
        drams
            .Property(stored => stored.Smoke)
            .HasConversion<string>()
            .HasMaxLength(TraitMaximumLength);
        drams
            .Property(stored => stored.Richness)
            .HasConversion<string>()
            .HasMaxLength(TraitMaximumLength);
        drams.Property(stored => stored.Story).HasMaxLength(Dram.StoryMaximumLength);
        drams.Property(stored => stored.Nose).HasMaxLength(Dram.NoteMaximumLength);
        drams.Property(stored => stored.Palate).HasMaxLength(Dram.NoteMaximumLength);
        drams.Property(stored => stored.Finish).HasMaxLength(Dram.NoteMaximumLength);
    }

    private static ValueConverter<DramId?, Guid?> DramConverter() =>
        new(
            id => id == null ? null : id.Value.Value,
            value => value == null ? null : new DramId(value.Value)
        );

    private static ValueConverter<BottleId?, Guid?> BottleConverter() =>
        new(
            id => id == null ? null : id.Value.Value,
            value => value == null ? null : new BottleId(value.Value)
        );

    public static void MapTastingAllowances(this ModelBuilder model) =>
        model.Entity<TastingAllowance>(allowance =>
        {
            allowance.ToTable(AllowancesTable);
            allowance.HasKey(stored => new { stored.Owner, stored.Month });
            allowance
                .Property(stored => stored.Owner)
                .HasConversion(OwnerColumns.OwnerIdConverter)
                .HasColumnName("owner_id");
            allowance
                .Property(stored => stored.Month)
                .HasConversion(month => month.FirstDay, firstDay => CalendarMonth.Of(firstDay))
                .HasColumnName("month");
            allowance.Property(stored => stored.Used).HasColumnName("used");
        });

    public static void MapTastingBudgets(this ModelBuilder model) =>
        model.Entity<TastingBudget>(budget =>
        {
            budget.ToTable(BudgetsTable);
            budget.HasKey(stored => stored.Month);
            budget
                .Property(stored => stored.Month)
                .HasConversion(month => month.FirstDay, firstDay => CalendarMonth.Of(firstDay))
                .HasColumnName("month");
            budget.Property(stored => stored.Used).HasColumnName("used");
        });
}
