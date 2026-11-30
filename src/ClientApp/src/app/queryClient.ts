import { QueryClient } from "@tanstack/react-query";

type RootKey = "auth" | "autofill" | "bottles" | "cabinets" | "menus" | "status";

declare module "@tanstack/react-query" {
  interface Register {
    queryKey: readonly [RootKey, ...ReadonlyArray<unknown>];
    mutationKey: readonly [RootKey, ...ReadonlyArray<unknown>];
  }
}

export const queryClient = new QueryClient();
