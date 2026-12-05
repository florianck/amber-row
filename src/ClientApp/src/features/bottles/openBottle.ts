import type { QueryClient } from "@tanstack/react-query";
import { orNotFound } from "../../apiClient/appError";
import { bottleQueries } from "./bottleQueries";
import { cachedFirst } from "../../state/cachedFirst";

export async function openBottle(queryClient: QueryClient, bottleId: string): Promise<void> {
  await orNotFound(cachedFirst(queryClient, bottleQueries.detail(bottleId)));
}
