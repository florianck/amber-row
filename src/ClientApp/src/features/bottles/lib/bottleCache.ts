import type { QueryClient } from "@tanstack/react-query";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { answered, outdated } from "../../../state/changes";
import { menuQueries } from "../../menus/menuQueries";
import { tastingQueries } from "../../tastings/tastingQueries";
import { bottleQueries } from "../bottleQueries";

export async function outdateCabinets(queryClient: QueryClient, ...cabinetIds: string[]) {
  await Promise.all([
    ...[...new Set(cabinetIds)].flatMap((cabinetId) => [
      outdated(queryClient, { queryKey: bottleQueries.list(cabinetId).queryKey }),
      outdated(queryClient, { queryKey: menuQueries.detail(cabinetId).queryKey }),
    ]),
    outdated(queryClient, { queryKey: tastingQueries.lists() }),
    outdated(queryClient, { queryKey: tastingQueries.details() }),
  ]);
}

export async function cacheBottle(queryClient: QueryClient, changed: Bottle, ...leftCabinetIds: string[]) {
  await answered(queryClient, bottleQueries.detail(changed.id).queryKey, changed);
  await outdateCabinets(queryClient, ...leftCabinetIds, changed.cabinetId);
}
