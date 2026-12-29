namespace AmberRow.Infrastructure.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Tastings;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

internal sealed class TastingAllowanceAndBudgetRepository(
    AmberRowDbContext db,
    IServiceScopeFactory scopes
) : ITastingAllowanceAndBudgetRepository
{
    public Task<TastingAllowance?> FindAllowance(
        OwnerId owner,
        CalendarMonth month,
        CancellationToken cancellationToken
    ) =>
        db
            .TastingAllowances.AsNoTracking()
            .SingleOrDefaultAsync(
                allowance => allowance.Owner == owner && allowance.Month == month,
                cancellationToken
            );

    public Task<Result<T>> Change<T>(
        OwnerId owner,
        CalendarMonth month,
        Func<TastingAllowance, TastingBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull =>
        Locked(owner, month, change, createsAllowance: true, cancellationToken);

    public Task GiveBack(
        OwnerId owner,
        CalendarMonth month,
        Action<TastingAllowance, TastingBudget> change,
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
        Func<TastingAllowance, TastingBudget, Result<T>> change,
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
                $"INSERT INTO tasting_allowances (owner_id, month, used) VALUES ({owner.Value}, {month.FirstDay}, 0) ON CONFLICT DO NOTHING",
                cancellationToken
            );
        }

        await own.Database.ExecuteSqlAsync(
            $"INSERT INTO tasting_budgets (month, used) VALUES ({month.FirstDay}, 0) ON CONFLICT DO NOTHING",
            cancellationToken
        );
        var allowance = await own
            .TastingAllowances.FromSql(
                $"SELECT * FROM tasting_allowances WHERE owner_id = {owner.Value} AND month = {month.FirstDay} FOR UPDATE"
            )
            .SingleOrDefaultAsync(cancellationToken)
            ?? TastingAllowance.Unused(owner, month);
        var budget = await own
            .TastingBudgets.FromSql(
                $"SELECT * FROM tasting_budgets WHERE month = {month.FirstDay} FOR UPDATE"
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
            .TastingAllowances.Where(allowance => allowance.Owner == owner)
            .ExecuteDeleteAsync(cancellationToken);
}
