import { QueryClient } from "@tanstack/react-query";
import { authQueries } from "../features/auth/authQueries";
import { offlineCache } from "../state/offlineCache";
import { answerOneFirstOnReturn } from "../state/oneRequestFirst";

type RootKey = "auth" | "autofill" | "bottles" | "cabinets" | "menus" | "status";

declare module "@tanstack/react-query" {
  interface Register {
    queryKey: readonly [RootKey, ...ReadonlyArray<unknown>];
    mutationKey: readonly [RootKey, ...ReadonlyArray<unknown>];
  }
}

export const queryClient = new QueryClient();
offlineCache.keepReadableOffline(queryClient, answerOneFirstOnReturn(queryClient, authQueries.me()));
