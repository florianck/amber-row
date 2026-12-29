import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { Cabinet } from "../../apiClient/generated/data-contracts";
import { rememberOpenedCabinet } from "../../state/lastOpenedCabinet";
import { cabinetQueries } from "./cabinetQueries";
import { cachedFirst } from "../../state/cachedFirst";

export async function openCabinet(queryClient: QueryClient, cabinetId: string): Promise<void> {
  const holdsIt = (cabinets: Cabinet[]) => cabinets.some((cabinet) => cabinet.id === cabinetId);
  const known = holdsIt(await loadCabinets(queryClient));
  // It may have been joined a moment ago on another device.
  if (!known && !holdsIt(await queryClient.query({ ...cabinetQueries.list(), staleTime: 0 }))) {
    notFound({ throw: true });
  }
  rememberOpenedCabinet(cabinetId);
}

export function loadCabinets(queryClient: QueryClient): Promise<Cabinet[]> {
  return cachedFirst(queryClient, cabinetQueries.list());
}
