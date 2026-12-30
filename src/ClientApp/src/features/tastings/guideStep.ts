export function requestedDram(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : 1;
}

export function shownDram(requested: number, count: number): number {
  return Math.min(requested, count);
}
