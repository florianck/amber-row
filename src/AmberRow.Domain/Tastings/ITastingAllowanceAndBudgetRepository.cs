namespace AmberRow.Domain.Tastings;

using AmberRow.Domain.Auth;

public interface ITastingAllowanceAndBudgetRepository
{
    Task<TastingAllowance?> FindAllowance(
        OwnerId owner,
        CalendarMonth month,
        CancellationToken cancellationToken
    );

    Task<Result<T>> Change<T>(
        OwnerId owner,
        CalendarMonth month,
        Func<TastingAllowance, TastingBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task GiveBack(
        OwnerId owner,
        CalendarMonth month,
        Action<TastingAllowance, TastingBudget> change,
        CancellationToken cancellationToken
    );

    Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken);
}
