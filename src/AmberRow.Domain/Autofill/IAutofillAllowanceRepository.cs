namespace AmberRow.Domain.Autofill;

using AmberRow.Domain.Auth;

public interface IAutofillAllowanceRepository
{
    Task<AutofillAllowance?> Find(
        OwnerId owner,
        AutofillMonth month,
        CancellationToken cancellationToken
    );

    Task<Result<T>> Change<T>(
        OwnerId owner,
        AutofillMonth month,
        Func<AutofillAllowance, Result<T>> change,
        CancellationToken cancellationToken
    )
        where T : notnull;

    Task Change(
        OwnerId owner,
        AutofillMonth month,
        Action<AutofillAllowance> change,
        CancellationToken cancellationToken
    );

    Task RemoveEveryAllowanceOf(OwnerId owner, CancellationToken cancellationToken);
}
