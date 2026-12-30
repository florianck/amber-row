import type { QueryClient } from "@tanstack/react-query";
import type { Bottle, Tasting } from "../../../apiClient/generated/data-contracts";
import { forgetShownDram } from "../../../state/lastShownDram";
import { bottleQueries } from "../../bottles/bottleQueries";
import { menuQueries } from "../../menus/menuQueries";
import { tastingQueries } from "../../tastings/tastingQueries";
import { cabinetQueries } from "../cabinetQueries";

export function forgetCabinet(queryClient: QueryClient, id: string) {
  queryClient.removeQueries({ queryKey: cabinetQueries.members(id).queryKey });
  queryClient.removeQueries({ queryKey: bottleQueries.list(id).queryKey });
  queryClient.removeQueries({ queryKey: menuQueries.detail(id).queryKey });
  queryClient.removeQueries({ queryKey: menuQueries.link(id).queryKey });
  queryClient.removeQueries({ queryKey: tastingQueries.list(id).queryKey });
  for (const [queryKey, tasting] of queryClient.getQueriesData<Tasting>({ queryKey: tastingQueries.details() })) {
    if (tasting?.cabinetId === id) {
      forgetShownDram(tasting.id);
      queryClient.removeQueries({ queryKey });
    }
  }
  for (const [queryKey, bottle] of queryClient.getQueriesData<Bottle>({ queryKey: bottleQueries.details() })) {
    if (bottle?.cabinetId === id) {
      queryClient.removeQueries({ queryKey });
    }
  }
}
