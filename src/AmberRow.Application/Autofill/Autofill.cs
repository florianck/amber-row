namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;

public sealed partial class Autofill(
    IAllowanceAndBudgetRepository allowancesAndBudgets,
    IPhotoStore photos,
    ILabelReader labels,
    ICurrentOwner currentOwner,
    TimeProvider clock,
    AutofillLimits limits,
    ILookupAllowanceAndBudgetRepository lookupAllowancesAndBudgets,
    LookupLimits lookupLimits,
    IBottleLookup bottleLookup,
    IReceipts receipts
)
{
    public async Task<Result<AutofillSuggestion>> Suggest(
        IReadOnlyList<PhotoKey> photoKeys,
        bool labelOnly,
        CancellationToken cancellationToken
    )
    {
        var owner = SignedInOwner();
        if (
            (await ReadAll(photoKeys, cancellationToken)).IsFailure(
                out var unreadable,
                out var read
            )
        )
        {
            return unreadable;
        }

        var month = CalendarMonth.Of(clock.GetUtcNow());
        if (
            (
                await allowancesAndBudgets.Change(
                    owner,
                    month,
                    (allowance, budget) => allowance.Reserve(limits, budget),
                    cancellationToken
                )
            ).IsFailure(out var refused, out var remaining)
        )
        {
            return refused;
        }

        var reading = await ReadOrRelease(read, labelOnly, owner, month, cancellationToken);
        var lookups = await LookupsLeft(cancellationToken);
        return reading.IsFailure(out var failed, out var label)
            ? failed
            : new AutofillSuggestion(
                label,
                new(remaining, limits.Allowance, month),
                lookups,
                ReceiptFor(label, labelOnly)
            );
    }

    private string? ReceiptFor(LabelReading label, bool labelOnly) =>
        labelOnly ? receipts.Issue(label.ProvenByTheLabel()) : null;

    public async Task<RemainingAllowance> Allowance(CancellationToken cancellationToken)
    {
        var owner = SignedInOwner();
        var month = CalendarMonth.Of(clock.GetUtcNow());
        var allowance = await allowancesAndBudgets.FindAllowance(owner, month, cancellationToken)
            ?? AutofillAllowance.Unused(owner, month);
        return new(allowance.RemainingOf(limits.Allowance), limits.Allowance, month);
    }

    private async Task<Result<Photo[]>> ReadAll(
        IReadOnlyList<PhotoKey> photoKeys,
        CancellationToken cancellationToken
    )
    {
        if (photoKeys.Count == 0)
        {
            return AutofillErrors.PhotoRequired;
        }

        if (photoKeys.Count > Photo.MaximumPerBottle)
        {
            return AutofillErrors.TooManyPhotos;
        }

        if (photoKeys.Distinct().Count() < photoKeys.Count)
        {
            return AutofillErrors.PhotoRepeated;
        }

        var read = new List<Photo>(photoKeys.Count);
        foreach (var photoKey in photoKeys)
        {
            if (await photos.Read(photoKey, cancellationToken) is not { } photo)
            {
                return PhotoErrors.NotFound;
            }

            read.Add(photo);
        }

        return read.ToArray();
    }

    private async Task<Result<LabelReading>> ReadOrRelease(
        IReadOnlyList<Photo> photos,
        bool labelOnly,
        OwnerId owner,
        CalendarMonth month,
        CancellationToken cancellationToken
    )
    {
        Result<LabelReading> reading;
        try
        {
            reading = await labels.Read(photos, labelOnly, cancellationToken);
        }
        catch
        {
            await ReleaseEvenIfTheRequestIsCancelled(owner, month);
            throw;
        }

        if (!reading.IsSuccess)
        {
            await ReleaseEvenIfTheRequestIsCancelled(owner, month);
        }

        return reading;
    }

    private Task ReleaseEvenIfTheRequestIsCancelled(OwnerId owner, CalendarMonth month) =>
        allowancesAndBudgets.GiveBack(
            owner,
            month,
            (allowance, budget) => allowance.Release(budget),
            CancellationToken.None
        );

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner uses Autofill.");
}
