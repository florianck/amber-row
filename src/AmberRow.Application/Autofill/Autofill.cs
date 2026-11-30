namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;

public sealed class Autofill(
    IAllowanceAndBudgetRepository allowancesAndBudgets,
    IPhotoStore photos,
    ILabelReader labels,
    ICurrentOwner currentOwner,
    TimeProvider clock,
    AutofillSettings settings
)
{
    public async Task<Result<AutofillSuggestion>> Suggest(
        string photoKey,
        CancellationToken cancellationToken
    )
    {
        var owner = SignedInOwner();
        if (PhotoKey.Parse(photoKey).IsFailure(out var invalid, out var key))
        {
            return invalid;
        }

        if (await photos.Read(key, cancellationToken) is not { } photo)
        {
            return PhotoErrors.NotFound;
        }

        var month = AutofillMonth.Of(clock.GetUtcNow());
        if (
            (
                await allowancesAndBudgets.Change(
                    owner,
                    month,
                    (allowance, budget) => allowance.Reserve(settings.Limits, budget),
                    cancellationToken
                )
            ).IsFailure(out var refused, out var remaining)
        )
        {
            return refused;
        }

        var reading = await ReadOrRelease(photo, owner, month, cancellationToken);
        return reading.IsFailure(out var failed, out var read)
            ? failed
            : new AutofillSuggestion(read, new(remaining, settings.Allowance, month));
    }

    public async Task<RemainingAllowance> Allowance(CancellationToken cancellationToken)
    {
        var owner = SignedInOwner();
        var month = AutofillMonth.Of(clock.GetUtcNow());
        var allowance = await allowancesAndBudgets.FindAllowance(owner, month, cancellationToken)
            ?? AutofillAllowance.Unused(owner, month);
        return new(allowance.RemainingOf(settings.Allowance), settings.Allowance, month);
    }

    private async Task<Result<LabelReading>> ReadOrRelease(
        Photo photo,
        OwnerId owner,
        AutofillMonth month,
        CancellationToken cancellationToken
    )
    {
        Result<LabelReading> reading;
        try
        {
            reading = await labels.Read(photo, cancellationToken);
        }
        catch
        {
            await Release(owner, month);
            throw;
        }

        if (!reading.IsSuccess)
        {
            await Release(owner, month);
        }

        return reading;
    }

    // The reservation goes back even when the Owner's request was cancelled, so it never leaks.
    private Task Release(OwnerId owner, AutofillMonth month) =>
        allowancesAndBudgets.Change(
            owner,
            month,
            (allowance, budget) => allowance.Release(budget),
            CancellationToken.None
        );

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner uses Autofill.");
}
