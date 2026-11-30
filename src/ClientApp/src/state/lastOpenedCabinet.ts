import type { Cabinet } from "../apiClient/generated/data-contracts";

const storageKey = "amber-row.last-opened-cabinet";

export function rememberOpenedCabinet(id: string): void {
  localStorage.setItem(storageKey, id);
}

export function cabinetToOpen(cabinets: readonly Cabinet[]): Cabinet | undefined {
  const lastOpened = localStorage.getItem(storageKey);
  return cabinets.find((cabinet) => cabinet.id === lastOpened) ?? cabinets[0];
}

export function forgetOpenedCabinet(): void {
  localStorage.removeItem(storageKey);
}
