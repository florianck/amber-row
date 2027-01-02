namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed partial class Autofill
{
    public async Task<Result<ReservedLookup>> ReserveLookup(
        LabelFacts typed,
        CancellationToken cancellationToken
    )
    {
        var owner = SignedInOwner();
        if (typed.AsSaved().IsFailure(out var invalid, out var facts))
        {
            return invalid;
        }

        var month = CalendarMonth.Of(clock.GetUtcNow());
        var reserved = await lookupAllowancesAndBudgets.Change(
            owner,
            month,
            (allowance, budget) => allowance.Reserve(lookupLimits, budget),
            cancellationToken
        );
        return reserved.IsFailure(out var refused, out var remaining)
            ? refused
            : new ReservedLookup(facts, owner, month, remaining);
    }

    public async Task<Result<FinishedLookup>> LookUp(
        ReservedLookup reserved,
        Action<LookupStep> report,
        CancellationToken cancellationToken
    )
    {
        var answered = false;
        try
        {
            var looked = await bottleLookup.LookUp(reserved.Facts, report, cancellationToken);
            if (looked.IsFailure(out var failed, out var lookup))
            {
                return failed;
            }

            var finished = new FinishedLookup(
                lookup,
                receipts.Issue(lookup.Values.ToSign(CalendarMonth.DayOf(clock.GetUtcNow()))),
                new(reserved.Remaining, lookupLimits.Allowance, reserved.Month)
            );
            answered = true;
            return finished;
        }
        finally
        {
            if (!answered && !cancellationToken.IsCancellationRequested)
            {
                await lookupAllowancesAndBudgets.GiveBack(
                    reserved.Owner,
                    reserved.Month,
                    (allowance, budget) => allowance.Release(budget),
                    CancellationToken.None
                );
            }
        }
    }

    public async Task<RemainingAllowance> LookupsLeft(CancellationToken cancellationToken)
    {
        var owner = SignedInOwner();
        var month = CalendarMonth.Of(clock.GetUtcNow());
        var allowance = await lookupAllowancesAndBudgets.FindAllowance(
            owner,
            month,
            cancellationToken
        ) ?? LookupAllowance.Unused(owner, month);
        return new(allowance.RemainingOf(lookupLimits.Allowance), lookupLimits.Allowance, month);
    }
}
