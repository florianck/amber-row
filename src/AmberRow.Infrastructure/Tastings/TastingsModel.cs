namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal static class TastingsModel
{
    public const string AllowancesTable = "tasting_allowances";

    public const string BudgetsTable = "tasting_budgets";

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
