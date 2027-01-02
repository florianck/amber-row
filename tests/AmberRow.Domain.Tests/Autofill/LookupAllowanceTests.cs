namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;

public sealed class LookupAllowanceTests
{
    private static readonly CalendarMonth November = CalendarMonth.Of(new DateOnly(2026, 11, 1));

    private readonly LookupBudget budget = LookupBudget.Unused(November);

    private static LookupAllowance Unused() =>
        LookupAllowance.Unused(new OwnerId(Guid.NewGuid()), November);

    private static LookupLimits Limits(int allowance, int budget = 100) => new(allowance, budget);

    [Fact]
    public void An_unused_Allowance_belongs_to_its_Owner_and_month_and_an_unused_Budget_to_its_month()
    {
        var florian = new OwnerId(Guid.NewGuid());

        var allowance = LookupAllowance.Unused(florian, November);

        Assert.Equal((florian, November, 0), (allowance.Owner, allowance.Month, allowance.Used));
        Assert.Equal((November, 0), (budget.Month, budget.Used));
    }

    [Fact]
    public void Each_reservation_leaves_one_less_and_uses_the_Budget_too()
    {
        var allowance = Unused();

        Assert.Equal(1, Reserved(allowance.Reserve(Limits(2), budget)));
        Assert.Equal(0, Reserved(allowance.Reserve(Limits(2), budget)));
        Assert.Equal(2, allowance.Used);
        Assert.Equal(2, budget.Used);
    }

    [Fact]
    public void A_used_up_Allowance_refuses_and_stays_used_up()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(Limits(1), budget));

        Assert.Equal(
            AutofillErrors.LookupAllowanceUsedUp,
            Refused(allowance.Reserve(Limits(1), budget))
        );
        Assert.Equal(1, allowance.Used);
        Assert.Equal(1, budget.Used);
        Assert.Equal(0, allowance.RemainingOf(1));
    }

    [Fact]
    public void A_used_up_Budget_refuses_and_leaves_the_Allowance_untouched()
    {
        var allowance = Unused();
        Reserved(Unused().Reserve(Limits(3, budget: 1), budget));

        Assert.Equal(
            AutofillErrors.LookupBudgetUsedUp,
            Refused(allowance.Reserve(Limits(3, budget: 1), budget))
        );
        Assert.Equal(0, allowance.Used);
        Assert.Equal(1, budget.Used);
    }

    [Fact]
    public void A_used_up_Allowance_is_named_before_a_used_up_Budget()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(Limits(1, budget: 1), budget));

        Assert.Equal(
            AutofillErrors.LookupAllowanceUsedUp,
            Refused(allowance.Reserve(Limits(1, budget: 1), budget))
        );
    }

    [Fact]
    public void A_lowered_Budget_stays_used_up()
    {
        Reserved(Unused().Reserve(Limits(3), budget));
        Reserved(Unused().Reserve(Limits(3), budget));

        Assert.True(budget.IsUsedUpBy(1));
        Assert.True(budget.IsUsedUpBy(2));
        Assert.False(budget.IsUsedUpBy(3));
        Assert.Equal(
            AutofillErrors.LookupBudgetUsedUp,
            Refused(Unused().Reserve(Limits(3, 1), budget))
        );
    }

    [Fact]
    public void A_lowered_Allowance_leaves_nothing_rather_than_less_than_nothing()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(Limits(3), budget));
        Reserved(allowance.Reserve(Limits(3), budget));

        Assert.Equal(0, allowance.RemainingOf(1));
        Assert.Equal(
            AutofillErrors.LookupAllowanceUsedUp,
            Refused(allowance.Reserve(Limits(1), budget))
        );
    }

    [Fact]
    public void A_released_reservation_is_available_again_but_never_more_than_was_reserved()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(Limits(1, budget: 1), budget));

        allowance.Release(budget);
        allowance.Release(budget);

        Assert.Equal(0, allowance.Used);
        Assert.Equal(0, budget.Used);
        Assert.Equal(0, Reserved(allowance.Reserve(Limits(1, budget: 1), budget)));
    }

    private static int Reserved(Result<int> reservation) =>
        reservation.Match(
            remaining => remaining,
            refused => throw new InvalidOperationException(refused.Code)
        );

    private static Error Refused(Result<int> reservation) =>
        reservation.Match(
            remaining => throw new InvalidOperationException($"{remaining} left"),
            refused => refused
        );
}
