import { type QueryClient, onlineManager } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { authQueries } from "./authQueries";
import { cachedFirst } from "../../state/cachedFirst";

export async function onlyWhenSignedOut(queryClient: QueryClient): Promise<void> {
  if (onlineManager.isOnline() && (await cachedFirst(queryClient, authQueries.me())) !== null) {
    redirect({ to: "/", throw: true });
  }
}

export async function onlyWhenSignedIn(queryClient: QueryClient): Promise<void> {
  if (onlineManager.isOnline() && (await cachedFirst(queryClient, authQueries.me())) === null) {
    redirect({ to: "/sign-in", throw: true });
  }
}

export function ownerToShow(queryClient: QueryClient): Promise<Owner | null> {
  return onlineManager.isOnline() ? cachedFirst(queryClient, authQueries.me()) : Promise.resolve(null);
}
