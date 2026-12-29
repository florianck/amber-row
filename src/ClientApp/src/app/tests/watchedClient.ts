import type { QueryClient } from "@tanstack/react-query";
import { vi } from "vitest";
import { anOwner } from "../../features/auth/authHandlers";
import { authQueries } from "../../features/auth/authQueries";
import { aListedBottle } from "../../features/bottles/bottleHandlers";
import { bottleQueries } from "../../features/bottles/bottleQueries";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { watchHeldData } from "../heldData";

export const me = authQueries.me().queryKey;
export const list = bottleQueries.list("c1").queryKey;
export const detail = bottleQueries.detail("b1").queryKey;

export function aWatchedClient() {
  const queryClient = createTestQueryClient();
  const reload = vi.fn<() => void>();
  watchHeldData(queryClient, reload);
  return { queryClient, reload };
}

export function askWhoIsSignedIn(queryClient: QueryClient) {
  return queryClient.query(authQueries.me());
}

export async function theCacheHasSpoken() {
  await new Promise((resolve) => {
    setTimeout(resolve, 10);
  });
}

export async function signedInWithData() {
  const watched = aWatchedClient();
  watched.queryClient.setQueryData(me, anOwner({ id: "florian" }));
  watched.queryClient.setQueryData(list, [aListedBottle({ id: "b1" })]);
  await theCacheHasSpoken();
  return watched;
}
