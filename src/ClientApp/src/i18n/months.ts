const monthName = new Intl.DateTimeFormat("de-DE", { month: "long", timeZone: "UTC" });

const yearAndMonth = /^(\d{4})-(\d{2})$/u;

export function monthsOf(month: string): { month: string; nextMonth: string } {
  const [, year = "", number = ""] = yearAndMonth.exec(month) ?? [];
  const first = Date.UTC(Number(year), Number(number) - 1, 1);
  const next = Date.UTC(Number(year), Number(number), 1);
  return { month: monthName.format(first), nextMonth: monthName.format(next) };
}
