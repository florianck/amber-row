const storageKey = "amber-row.last-shown-dram";

interface ShownDram {
  tasting: string;
  dram: number;
}

function isShownDram(value: unknown): value is ShownDram {
  return (
    typeof value === "object" &&
    value !== null &&
    "tasting" in value &&
    typeof value.tasting === "string" &&
    "dram" in value &&
    typeof value.dram === "number"
  );
}

function parsed(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch {
    return undefined;
  }
}

function remembered(): ShownDram | undefined {
  const value = parsed(localStorage.getItem(storageKey) ?? "null");
  return isShownDram(value) ? value : undefined;
}

export function rememberShownDram(tasting: string, dram: number): void {
  localStorage.setItem(storageKey, JSON.stringify({ tasting, dram }));
}

export function lastShownDram(tasting: string): number | undefined {
  const shown = remembered();
  return shown?.tasting === tasting ? shown.dram : undefined;
}

export function forgetShownDram(tasting?: string): void {
  if (tasting === undefined || remembered()?.tasting === tasting) {
    localStorage.removeItem(storageKey);
  }
}
