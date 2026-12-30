namespace AmberRow.Infrastructure.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal static class AutofillModel
{
    public const string AllowancesTable = "autofill_allowances";

    public const string BudgetsTable = "autofill_budgets";

    public static void MapAutofillAllowances(this ModelBuilder model) =>
        model.Entity<AutofillAllowance>(allowance =>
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

    public static void MapAutofillBudgets(this ModelBuilder model) =>
        model.Entity<AutofillBudget>(budget =>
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
