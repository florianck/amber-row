import type { Menu, MenuBottle } from "../../../apiClient/generated/data-contracts";

export function bottleOnMenu(menu: Menu, bottleId: string): MenuBottle | undefined {
  return menu.sections.flatMap((section) => section.bottles).find((bottle) => bottle.id === bottleId);
}
