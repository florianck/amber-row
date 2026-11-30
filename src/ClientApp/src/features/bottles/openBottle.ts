import type { QueryClient } from "@tanstack/react-query";
import { orNotFound } from "../../apiClient/appError";
import { bottleQueries } from "./bottleQueries";

export async function openBottle(queryClient: QueryClient, bottleId: string): Promise<void> {
  await orNotFound(queryClient.query(bottleQueries.detail(bottleId)));
}
