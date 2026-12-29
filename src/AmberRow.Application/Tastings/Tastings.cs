namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;

public sealed class Tastings(
    ITastingRepository tastings,
    IBottleOnOfferReader bottlesOnOffer,
    IUnitOfWork unitOfWork,
    ITastingAllowanceAndBudgetRepository allowancesAndBudgets,
    ICurrentOwner currentOwner,
    TimeProvider clock,
    TastingLimits limits
)
{
    public async Task<RemainingAllowance> Allowance(CancellationToken cancellationToken)
    {
        var owner = SignedInOwner();
        var month = CalendarMonth.Of(clock.GetUtcNow());
        var allowance = await allowancesAndBudgets.FindAllowance(owner, month, cancellationToken)
            ?? TastingAllowance.Unused(owner, month);
        return new(allowance.RemainingOf(limits.Allowance), limits.Allowance, month);
    }

    public async Task<Result<TastingDetails>> LineUpByHand(
        CabinetId cabinet,
        TastingByHand byHand,
        CancellationToken cancellationToken
    )
    {
        var isMember = await tastings.HasMember(cabinet, SignedInOwner(), cancellationToken);
        if (Tasting.OpenedByAMember(isMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        var found = (await bottlesOnOffer.Of(byHand.Bottles, cancellationToken)).ToDictionary(
            bottle => bottle.Id
        );
        if (!byHand.Bottles.All(found.ContainsKey))
        {
            return TastingsErrors.BottleNotSuitable;
        }

        if (
            Tasting
                .ByHand(
                    cabinet,
                    isMember,
                    byHand.Title,
                    byHand.Tasters,
                    [.. byHand.Bottles.Select(id => found[id])],
                    clock.GetUtcNow()
                )
                .IsFailure(out var refused, out var tasting)
        )
        {
            return refused;
        }

        tastings.Add(tasting);
        await unitOfWork.SaveChanges(cancellationToken);
        return await Details(tasting, cancellationToken);
    }

    public async Task<Result<IReadOnlyList<TastingSummary>>> InCabinet(
        CabinetId cabinet,
        CancellationToken cancellationToken
    )
    {
        var isMember = await tastings.HasMember(cabinet, SignedInOwner(), cancellationToken);
        if (Tasting.OpenedByAMember(isMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        var stored = await tastings.InCabinet(cabinet, cancellationToken);
        var shelf = (
            await bottlesOnOffer.StillIn(
                cabinet,
                [
                    .. stored
                        .SelectMany(tasting => tasting.Drams)
                        .Select(dram => dram.Bottle)
                        .OfType<BottleId>(),
                ],
                cancellationToken
            )
        ).ToDictionary(bottle => bottle.Id);
        TastingSummary[] listed = [.. stored.Select(tasting => TastingSummary.Of(tasting, shelf))];
        return listed;
    }

    public async Task<Result<TastingDetails>> Find(
        TastingId id,
        CancellationToken cancellationToken
    ) =>
        await tastings.Find(id, cancellationToken) is { } tasting
            ? await Details(tasting, cancellationToken)
            : TastingsErrors.NotFound;

    public async Task<Result<TastingDetails>> SetLineUp(
        TastingId id,
        IReadOnlyList<LineUpEntry> lineUp,
        CancellationToken cancellationToken
    )
    {
        var changed = await tastings.Change(
            id,
            async tasting =>
                tasting.SetLineUp(
                    lineUp,
                    await bottlesOnOffer.Of(
                        [.. lineUp.Select(entry => entry.Bottle).OfType<BottleId>()],
                        cancellationToken
                    )
                ),
            cancellationToken
        );
        return changed.IsFailure(out var refused, out var saved)
            ? refused
            : await Details(saved, cancellationToken);
    }

    public async Task<Result<TastingDetails>> Complete(
        TastingId id,
        DramId? favourite,
        CancellationToken cancellationToken
    )
    {
        var changed = await tastings.Change(
            id,
            tasting => Task.FromResult(tasting.Complete(favourite, clock.GetUtcNow())),
            cancellationToken
        );
        return changed.IsFailure(out var refused, out var completed)
            ? refused
            : await Details(completed, cancellationToken);
    }

    public async Task<Result> Delete(TastingId id, CancellationToken cancellationToken)
    {
        var deleted = await tastings.Change(
            id,
            tasting =>
            {
                tastings.Remove(tasting);
                return Task.FromResult(Result.Success);
            },
            cancellationToken
        );
        return deleted.IsFailure(out var refused, out _) ? refused : Result.Success;
    }

    private async Task<TastingDetails> Details(
        Tasting tasting,
        CancellationToken cancellationToken
    ) =>
        TastingDetails.Of(
            tasting,
            await bottlesOnOffer.StillIn(
                tasting.Cabinet,
                [.. tasting.Drams.Select(dram => dram.Bottle).OfType<BottleId>()],
                cancellationToken
            )
        );

    private OwnerId SignedInOwner() =>
        currentOwner.Id
        ?? throw new InvalidOperationException("Only a signed-in Owner uses Tastings.");
}
