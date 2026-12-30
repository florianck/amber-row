import type { Dram } from "../../apiClient/generated/data-contracts";

export type DramTone = 1 | 2 | 3 | 4 | 5;

export const toneClasses = {
  1: "[--tone:var(--color-dram-1)]",
  2: "[--tone:var(--color-dram-2)]",
  3: "[--tone:var(--color-dram-3)]",
  4: "[--tone:var(--color-dram-4)]",
  5: "[--tone:var(--color-dram-5)]",
} as const;

export function dramTone({
  smoke,
  richness,
  alcoholByVolume,
}: Pick<Dram, "smoke" | "richness" | "alcoholByVolume">): DramTone {
  const strength = alcoholByVolume ?? 0;
  if (smoke === "clear" && strength >= 50) {
    return 5;
  }
  if (smoke === "clear" || strength >= 50) {
    return 4;
  }
  if (richness === "rich" || smoke === "light") {
    return 3;
  }
  const noTraits = smoke === null && richness === null;
  return richness === "medium" || (noTraits && strength >= 43) ? 2 : 1;
}
