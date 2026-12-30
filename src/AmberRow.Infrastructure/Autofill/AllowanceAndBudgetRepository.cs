namespace AmberRow.Infrastructure.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

internal sealed class AllowanceAndBudgetRepository(
    AmberRowDbContext db,
    IServiceScopeFactory scopes
) : IAllowanceAndBudgetRepository
{
    public Task<AutofillAllowance?> FindAllowance(
        OwnerId owner,
        CalendarMonth month,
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
        CalendarMonth month,
        Func<AutofillAllowance, AutofillBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull =>
        Locked(owner, month, change, createsAllowance: true, cancellationToken);

    public Task GiveBack(
        OwnerId owner,
        CalendarMonth month,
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
            createsAllowance: false,
            cancellationToken
        );

    private async Task<Result<T>> Locked<T>(
        OwnerId owner,
        CalendarMonth month,
        Func<AutofillAllowance, AutofillBudget, Result<T>> change,
        bool createsAllowance,
        CancellationToken cancellationToken
    )
        where T : notnull
    {
        await using var scope = scopes.CreateAsyncScope();
        var own = scope.ServiceProvider.GetRequiredService<AmberRowDbContext>();
        await using var transaction = await own.Database.BeginTransactionAsync(cancellationToken);
        if (createsAllowance)
        {
            await own.Database.ExecuteSqlAsync(
                $"INSERT INTO autofill_allowances (owner_id, month, used) VALUES ({owner.Value}, {month.FirstDay}, 0) ON CONFLICT DO NOTHING",
                cancellationToken
            );
        }

        await own.Database.ExecuteSqlAsync(
            $"INSERT INTO autofill_budgets (month, used) VALUES ({month.FirstDay}, 0) ON CONFLICT DO NOTHING",
            cancellationToken
        );
        var allowance = await own
            .AutofillAllowances.FromSql(
                $"SELECT * FROM autofill_allowances WHERE owner_id = {owner.Value} AND month = {month.FirstDay} FOR UPDATE"
            )
            .SingleOrDefaultAsync(cancellationToken)
            ?? AutofillAllowance.Unused(owner, month);
        var budget = await own
            .AutofillBudgets.FromSql(
                $"SELECT * FROM autofill_budgets WHERE month = {month.FirstDay} FOR UPDATE"
            )
            .SingleAsync(cancellationToken);
        var changed = change(allowance, budget);
        if (changed.IsSuccess)
        {
            await own.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        return changed;
    }

    public Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken) =>
        db
            .AutofillAllowances.Where(allowance => allowance.Owner == owner)
            .ExecuteDeleteAsync(cancellationToken);
}
