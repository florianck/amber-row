import type { SpiritCategory } from "../../../apiClient/generated/data-contracts";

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
