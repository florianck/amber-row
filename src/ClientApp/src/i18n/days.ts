const berlinDay = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" });

export function dayInBerlin(instant: string): string {
  return berlinDay.format(new Date(instant));
}
