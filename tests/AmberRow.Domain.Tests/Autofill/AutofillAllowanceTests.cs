namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;

public sealed class AutofillAllowanceTests
{
    private static AutofillAllowance Unused() =>
        AutofillAllowance.Unused(
            new OwnerId(Guid.NewGuid()),
            AutofillMonth.Of(new DateOnly(2026, 11, 1))
        );

    [Fact]
    public void Each_reservation_leaves_one_less()
    {
        var allowance = Unused();

        Assert.Equal(1, Reserved(allowance.Reserve(2)));
        Assert.Equal(0, Reserved(allowance.Reserve(2)));
        Assert.Equal(2, allowance.Used);
    }

    [Fact]
    public void A_used_up_Allowance_refuses_and_stays_used_up()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(1));

        Assert.Equal(AutofillErrors.AllowanceUsedUp, Refused(allowance.Reserve(1)));
        Assert.Equal(1, allowance.Used);
        Assert.Equal(0, allowance.RemainingOf(1));
    }

    [Fact]
    public void A_lowered_Allowance_leaves_nothing_rather_than_less_than_nothing()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(3));
        Reserved(allowance.Reserve(3));

        Assert.Equal(0, allowance.RemainingOf(1));
        Assert.Equal(AutofillErrors.AllowanceUsedUp, Refused(allowance.Reserve(1)));
    }

    [Fact]
    public void A_released_reservation_is_available_again_but_never_more_than_the_Allowance()
    {
        var allowance = Unused();
        Reserved(allowance.Reserve(1));

        allowance.Release();
        allowance.Release();

        Assert.Equal(0, allowance.Used);
        Assert.Equal(0, Reserved(allowance.Reserve(1)));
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
