import type { QueryClient } from "@tanstack/react-query";
import { orNotFound } from "../../apiClient/appError";
import { bottleQueries } from "./bottleQueries";
import { cachedFirst } from "../../state/cachedFirst";
import { answeredJustNow } from "../../state/freshness";

export async function openCurrentBottle(queryClient: QueryClient, bottleId: string): Promise<void> {
  await orNotFound(queryClient.query({ ...bottleQueries.detail(bottleId), staleTime: answeredJustNow }));
}

export async function openBottle(queryClient: QueryClient, bottleId: string): Promise<void> {
  await orNotFound(cachedFirst(queryClient, bottleQueries.detail(bottleId)));
}
