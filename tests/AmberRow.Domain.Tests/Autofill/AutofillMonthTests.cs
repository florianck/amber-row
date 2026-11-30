namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

public sealed class AutofillMonthTests
{
    public static TheoryData<DateTimeOffset, string> Instants =>
        new()
        {
            { new(2026, 11, 30, 22, 59, 59, TimeSpan.Zero), "2026-11" },
            { new(2026, 11, 30, 23, 0, 0, TimeSpan.Zero), "2026-12" },
            { new(2027, 3, 31, 21, 59, 59, TimeSpan.Zero), "2027-03" },
            { new(2027, 3, 31, 22, 0, 0, TimeSpan.Zero), "2027-04" },
            { new(2026, 10, 31, 22, 59, 59, TimeSpan.Zero), "2026-10" },
            { new(2026, 10, 31, 23, 0, 0, TimeSpan.Zero), "2026-11" },
            { new(2026, 12, 31, 23, 30, 0, TimeSpan.Zero), "2027-01" },
            { new(2026, 11, 1, 0, 30, 0, TimeSpan.FromHours(1)), "2026-11" },
        };

    [Theory]
    [MemberData(nameof(Instants))]
    public void The_month_turns_at_midnight_in_Berlin_in_summer_and_in_winter(
        DateTimeOffset instant,
        string month
    ) => Assert.Equal(month, AutofillMonth.Of(instant).ToString());

    [Fact]
    public void Any_day_belongs_to_the_month_that_starts_on_the_first() =>
        Assert.Equal(
            new DateOnly(2026, 11, 1),
            AutofillMonth.Of(new DateOnly(2026, 11, 30)).FirstDay
        );

    [Fact]
    public void Two_days_of_one_month_are_the_same_month() =>
        Assert.Equal(
            AutofillMonth.Of(new DateOnly(2026, 11, 2)),
            AutofillMonth.Of(new DateOnly(2026, 11, 29))
        );
}
