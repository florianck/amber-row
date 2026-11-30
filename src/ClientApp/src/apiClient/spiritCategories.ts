import type { SpiritCategory } from "./generated/data-contracts";

export const spiritCategories = [
  "whisky",
  "brandy-and-cognac",
  "rum",
  "gin",
  "vodka",
  "tequila-and-mezcal",
  "liqueur",
  "other",
] as const satisfies readonly SpiritCategory[];

export function isSpiritCategory(value: unknown): value is SpiritCategory {
  return spiritCategories.some((category) => category === value);
}
