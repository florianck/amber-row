import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { orNotFound } from "../../apiClient/appError";
import type { Menu } from "../../apiClient/generated/data-contracts";
import { menuQueries } from "./menuQueries";
import { bottleOnMenu } from "./lib/bottleOnMenu";

export function openMenu(queryClient: QueryClient, cabinetId: string): Promise<Menu> {
  return orNotFound(queryClient.query(menuQueries.detail(cabinetId)));
}

export async function openMenuBottle(queryClient: QueryClient, cabinetId: string, bottleId: string): Promise<void> {
  if (bottleOnMenu(await openMenu(queryClient, cabinetId), bottleId) === undefined) {
    notFound({ throw: true });
  }
}
