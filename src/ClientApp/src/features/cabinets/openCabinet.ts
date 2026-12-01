import type { QueryClient } from "@tanstack/react-query";
import { orNotFound } from "../../apiClient/appError";
import { rememberOpenedCabinet } from "../../state/lastOpenedCabinet";
import { cabinetQueries } from "./cabinetQueries";

export async function openCabinet(queryClient: QueryClient, cabinetId: string): Promise<void> {
  await orNotFound(queryClient.query(cabinetQueries.detail(cabinetId)));
  rememberOpenedCabinet(cabinetId);
}
