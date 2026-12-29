import type { QueryClient } from "@tanstack/react-query";
import { orNotFound } from "../../apiClient/appError";
import { cachedFirst } from "../../state/cachedFirst";
import { tastingQueries } from "./tastingQueries";

export async function openTasting(queryClient: QueryClient, tastingId: string): Promise<void> {
  await orNotFound(cachedFirst(queryClient, tastingQueries.detail(tastingId)));
}
