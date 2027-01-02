namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Auth;

public interface ILookupAllowanceAndBudgetRepository
{
    Task<LookupAllowance?> FindAllowance(
        OwnerId owner,
        CalendarMonth month,
        CancellationToken cancellationToken
    );

    Task<Result<T>> Change<T>(
        OwnerId owner,
        CalendarMonth month,
        Func<LookupAllowance, LookupBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task GiveBack(
        OwnerId owner,
        CalendarMonth month,
        Action<LookupAllowance, LookupBudget> change,
        CancellationToken cancellationToken
    );

    Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken);
}
