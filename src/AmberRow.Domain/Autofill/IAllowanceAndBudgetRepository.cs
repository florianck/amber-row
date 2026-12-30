namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Auth;

public interface IAllowanceAndBudgetRepository
{
    Task<AutofillAllowance?> FindAllowance(
        OwnerId owner,
        CalendarMonth month,
        CancellationToken cancellationToken
    );

    Task<Result<T>> Change<T>(
        OwnerId owner,
        CalendarMonth month,
        Func<AutofillAllowance, AutofillBudget, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task GiveBack(
        OwnerId owner,
        CalendarMonth month,
        Action<AutofillAllowance, AutofillBudget> change,
        CancellationToken cancellationToken
    );

    Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken);
}
