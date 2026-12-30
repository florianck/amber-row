import { QueryClient } from "@tanstack/react-query";
import { offlineCache } from "../state/offlineCache";

type RootKey = "auth" | "autofill" | "bottles" | "cabinets" | "menus" | "status" | "tastings";

declare module "@tanstack/react-query" {
  interface Register {
    queryKey: readonly [RootKey, ...ReadonlyArray<unknown>];
    mutationKey: readonly [RootKey, ...ReadonlyArray<unknown>];
  }
}

export const queryClient = new QueryClient();
offlineCache.keepReadableOffline(queryClient);
