import type { ListedBottle } from "../../apiClient/generated/data-contracts";

export function suitableBottles(bottles: ListedBottle[]) {
  const whiskies = bottles.filter((bottle) => bottle.spiritCategory === "whisky" && !bottle.finished);
  const onMenu = whiskies.filter((bottle) => !bottle.offMenu);
  return { forSuggestion: onMenu, byHand: [...onMenu, ...whiskies.filter((bottle) => bottle.offMenu)] };
}
