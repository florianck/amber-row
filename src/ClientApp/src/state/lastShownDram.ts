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

// Browsers throw on any access when the person has blocked site data, and on writes when storage is full.
function fromStorage<T>(access: (storage: Storage) => T): T | undefined {
  try {
    return access(localStorage);
  } catch {
    return undefined;
  }
}

function remembered(): ShownDram | undefined {
  const value = parsed(fromStorage((storage) => storage.getItem(storageKey)) ?? "null");
  return isShownDram(value) ? value : undefined;
}

export function rememberShownDram(tasting: string, dram: number): void {
  fromStorage((storage) => {
    storage.setItem(storageKey, JSON.stringify({ tasting, dram }));
  });
}

export function lastShownDram(tasting: string): number | undefined {
  const shown = remembered();
  return shown?.tasting === tasting ? shown.dram : undefined;
}

export function forgetShownDram(tasting?: string): void {
  if (tasting === undefined || remembered()?.tasting === tasting) {
    fromStorage((storage) => {
      storage.removeItem(storageKey);
    });
  }
}
