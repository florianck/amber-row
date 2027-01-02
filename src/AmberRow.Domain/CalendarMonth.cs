namespace AmberRow.Domain;

public sealed record CalendarMonth
{
    private CalendarMonth(DateOnly firstDay)
    {
        FirstDay = firstDay;
    }

    public DateOnly FirstDay { get; }

    // The Operator's Allowance and Budget run by the calendar month in Germany (ADR-0015).
    private static TimeZoneInfo Berlin => TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin");

    public static DateOnly DayOf(DateTimeOffset instant) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(instant, Berlin).DateTime);

    public static CalendarMonth Of(DateTimeOffset instant) => Of(DayOf(instant));

    public static CalendarMonth Of(DateOnly day) => new(new DateOnly(day.Year, day.Month, 1));

    public override string ToString() =>
        FirstDay.ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture);
}
