namespace AmberRow.Infrastructure.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

internal sealed class AllowanceAndBudgetRepository(AmberRowDbContext db)
    : IAllowanceAndBudgetRepository
{
    public Task<AutofillAllowance?> FindAllowance(
        OwnerId owner,
        AutofillMonth month,
        CancellationToken cancellationToken
    ) =>
        db
            .AutofillAllowances.AsNoTracking()
            .SingleOrDefaultAsync(
                allowance => allowance.Owner == owner && allowance.Month == month,
                cancellationToken
            );

    public Task<Result<T>> Change<T>(
        OwnerId owner,
        AutofillMonth month,
        Func<AutofillAllowance, AutofillBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull => Locked(owner, month, change, cancellationToken);

    public Task Change(
        OwnerId owner,
        AutofillMonth month,
        Action<AutofillAllowance, AutofillBudget> change,
        CancellationToken cancellationToken
    ) =>
        Locked(
            owner,
            month,
            (allowance, budget) =>
            {
                change(allowance, budget);
                return (Result<bool>)true;
            },
            cancellationToken
        );

    private async Task<Result<T>> Locked<T>(
        OwnerId owner,
        AutofillMonth month,
        Func<AutofillAllowance, AutofillBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Created lazily; ON CONFLICT makes a concurrent first Autofill of the month wait for the other's row.
        // Every change locks the Allowance before the Budget, so two changes cannot deadlock.
        await db.Database.ExecuteSqlAsync(
            $"INSERT INTO autofill_allowances (owner_id, month, used) VALUES ({owner.Value}, {month.FirstDay}, 0) ON CONFLICT DO NOTHING",
            cancellationToken
        );
        await db.Database.ExecuteSqlAsync(
            $"INSERT INTO autofill_budgets (month, used) VALUES ({month.FirstDay}, 0) ON CONFLICT DO NOTHING",
            cancellationToken
        );
        var allowance = await db
            .AutofillAllowances.FromSql(
                $"SELECT * FROM autofill_allowances WHERE owner_id = {owner.Value} AND month = {month.FirstDay} FOR UPDATE"
            )
            .SingleAsync(cancellationToken);
        var budget = await db
            .AutofillBudgets.FromSql(
                $"SELECT * FROM autofill_budgets WHERE month = {month.FirstDay} FOR UPDATE"
            )
            .SingleAsync(cancellationToken);
        try
        {
            var changed = change(allowance, budget);
            if (changed.IsSuccess)
            {
                await db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }

            return changed;
        }
        finally
        {
            db.Entry(allowance).State = EntityState.Detached;
            db.Entry(budget).State = EntityState.Detached;
        }
    }

    public Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken) =>
        db
            .AutofillAllowances.Where(allowance => allowance.Owner == owner)
            .ExecuteDeleteAsync(cancellationToken);
}
