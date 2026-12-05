import type { QueryClient } from "@tanstack/react-query";
import type { Cabinet } from "../../apiClient/generated/data-contracts";
import { orNotFound } from "../../apiClient/appError";
import { rememberOpenedCabinet } from "../../state/lastOpenedCabinet";
import { cabinetQueries } from "./cabinetQueries";
import { cachedFirst } from "../../state/cachedFirst";

export async function openCabinet(queryClient: QueryClient, cabinetId: string): Promise<void> {
  await orNotFound(cachedFirst(queryClient, cabinetQueries.detail(cabinetId)));
  rememberOpenedCabinet(cabinetId);
}

export function loadCabinets(queryClient: QueryClient): Promise<Cabinet[]> {
  return cachedFirst(queryClient, cabinetQueries.list());
}
