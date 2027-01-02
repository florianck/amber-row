const berlinDay = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" });

export function dayInBerlin(instant: string): string {
  return berlinDay.format(new Date(instant));
}

const calendarDay = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: string): string {
  return calendarDay.format(new Date(date));
}
