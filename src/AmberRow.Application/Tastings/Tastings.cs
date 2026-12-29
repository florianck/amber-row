namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tastings;
using Microsoft.Extensions.Logging;

public sealed partial class Tastings(
    ITastingRepository tastings,
    IBottleOnOfferReader bottlesOnOffer,
    ITastingAllowanceAndBudgetRepository allowancesAndBudgets,
    ITastingAdvisor advisor,
    ICurrentOwner currentOwner,
    TimeProvider clock,
    TastingLimits limits,
    ILogger<Tastings> logger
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

    public async Task<Result<TastingDetails>> Suggest(
        CabinetId cabinet,
        TastingRequest request,
        CancellationToken cancellationToken
    )
    {
        var owner = SignedInOwner();
        var isMember = await tastings.HasMember(cabinet, owner, cancellationToken);
        if (Tasting.OpenedByAMember(isMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        var wish = string.IsNullOrWhiteSpace(request.Wish) ? null : request.Wish.Trim();
        if (Accepted(request, wish).IsFailure(out var unacceptable))
        {
            return unacceptable;
        }

        BottleOnOffer[] suitable =
        [
            .. (await bottlesOnOffer.InCabinet(cabinet, cancellationToken)).Where(bottle =>
                bottle.IsSuitableForASuggestion
            ),
        ];
        if (Tasting.CanBePouredFrom(suitable.Length, request.BottleCount).IsFailure(out var tooFew))
        {
            return tooFew;
        }

        cancellationToken.ThrowIfCancellationRequested();
        var month = CalendarMonth.Of(clock.GetUtcNow());
        // Not cancellable: a cancellation that arrives during the commit would keep the reservation.
        if (
            (
                await allowancesAndBudgets.Change(
                    owner,
                    month,
                    (allowance, budget) => allowance.Reserve(limits, budget),
                    CancellationToken.None
                )
            ).IsFailure(out var usedUp, out _)
        )
        {
            return usedUp;
        }

        Result<Tasting> suggested;
        try
        {
            suggested = await AskAndSave(cabinet, request, wish, suitable);
        }
        catch
        {
            await Release(owner, month);
            throw;
        }

        if (suggested.IsFailure(out var failed, out var tasting))
        {
            await Release(owner, month);
            return failed;
        }

        return await Details(tasting, CancellationToken.None);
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

        var lined = await tastings.Add(
            cabinet,
            () => PlanByHand(cabinet, isMember, byHand, cancellationToken),
            cancellationToken
        );
        return lined.IsFailure(out var refused, out var tasting)
            ? refused
            : await Details(tasting, cancellationToken);
    }

    private async Task<Result<Tasting>> PlanByHand(
        CabinetId cabinet,
        bool byAMember,
        TastingByHand byHand,
        CancellationToken cancellationToken
    )
    {
        if (Tasting.CanHold(byHand.Bottles.Count).IsFailure(out var wrongSize))
        {
            return wrongSize;
        }

        var found = (
            await bottlesOnOffer.KeptUntilSaved(byHand.Bottles, cancellationToken)
        ).ToDictionary(bottle => bottle.Id);
        return byHand.Bottles.All(found.ContainsKey)
            ? Tasting.ByHand(
                cabinet,
                byAMember,
                byHand.Title,
                byHand.Tasters,
                [.. byHand.Bottles.Select(id => found[id])],
                clock.GetUtcNow()
            )
            : TastingsErrors.BottleNotSuitable;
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
                    await bottlesOnOffer.KeptUntilSaved(
                        Tasting.CanHold(lineUp.Count).IsSuccess
                            ? [.. lineUp.Select(entry => entry.Bottle).OfType<BottleId>()]
                            : [],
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

    private static Result Accepted(TastingRequest request, string? wish) =>
        Tasting.CanBeSetFor(request.Tasters, request.BottleCount).IsFailure(out var wrongSize)
            ? wrongSize
            : Tasting.CanBeWished(wish);

    private async Task<Result<Tasting>> AskAndSave(
        CabinetId cabinet,
        TastingRequest request,
        string? wish,
        IReadOnlyList<BottleOnOffer> suitable
    )
    {
        var asked = await advisor.Suggest(
            suitable,
            request.BottleCount,
            wish,
            CancellationToken.None
        );
        if (asked.IsFailure(out var unanswered, out var suggestion))
        {
            return unanswered;
        }

        if (
            Tasting
                .Suggested(
                    cabinet,
                    request.Tasters,
                    request.BottleCount,
                    suitable,
                    suggestion,
                    clock.GetUtcNow()
                )
                .IsFailure(out var refused, out var tasting)
        )
        {
            LogRefusedSuggestion(
                logger,
                Tasting.RuleBrokenBy(suggestion, cabinet, request.BottleCount, suitable)
            );
            return refused;
        }

        return await tastings.Add(
            cabinet,
            () => KeepingWhatIsLeft(tasting),
            CancellationToken.None
        );
    }

    private async Task<Result<Tasting>> KeepingWhatIsLeft(Tasting tasting)
    {
        tasting.UnlinkBottlesOtherThan(
            await bottlesOnOffer.KeptUntilSaved(
                [.. tasting.Drams.Select(dram => dram.Bottle).OfType<BottleId>()],
                CancellationToken.None
            )
        );
        return tasting;
    }

    private Task Release(OwnerId owner, CalendarMonth month) =>
        allowancesAndBudgets.GiveBack(
            owner,
            month,
            (allowance, budget) => allowance.Release(budget),
            CancellationToken.None
        );

    [LoggerMessage(
        LogLevel.Warning,
        "A Tasting Suggestion was refused: it breaks the rule {Rule}."
    )]
    private static partial void LogRefusedSuggestion(ILogger logger, SuggestionRule? rule);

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
