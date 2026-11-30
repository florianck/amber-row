import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { type Query, type QueryClient, defaultShouldDehydrateQuery, onlineManager } from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { createStore, del, get, set } from "idb-keyval";

declare global {
  interface ImportMetaEnv {
    readonly BUILD_VERSION: string;
  }
}

const readableOffline = ["cabinets", "bottles"] as const;
const sevenDays = 7 * 24 * 60 * 60 * 1000;

function isReadableOffline(query: Query): boolean {
  return readableOffline.some((rootKey) => rootKey === query.queryKey[0]);
}

function followTheBrowsersConnection(): void {
  onlineManager.setEventListener((setOnline) => {
    const online = () => {
      setOnline(true);
    };
    const offline = () => {
      setOnline(false);
    };
    setOnline(navigator.onLine);
    globalThis.addEventListener("online", online);
    globalThis.addEventListener("offline", offline);
    return () => {
      globalThis.removeEventListener("online", online);
      globalThis.removeEventListener("offline", offline);
    };
  });
}

function device() {
  return createStore("amber-row", "offline-cache");
}

const persister = createAsyncStoragePersister({
  storage: {
    getItem: (key) => get<string>(key, device()),
    setItem: (key, value: string) => set(key, value, device()),
    removeItem: (key) => del(key, device()),
  },
});

const persistOptions = {
  persister,
  maxAge: sevenDays,
  buster: import.meta.env.BUILD_VERSION,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => isReadableOffline(query) && defaultShouldDehydrateQuery(query),
    shouldDehydrateMutation: () => false,
  },
} satisfies Omit<PersistQueryClientOptions, "queryClient">;

export const offlineCache = {
  persistOptions,
  keepReadableOffline: (queryClient: QueryClient): void => {
    followTheBrowsersConnection();
    const defaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({
      ...defaults,
      queries: {
        ...defaults.queries,
        networkMode: "always",
        staleTime: () => (onlineManager.isOnline() ? 0 : Number.POSITIVE_INFINITY),
      },
      mutations: { ...defaults.mutations, networkMode: "always" },
    });
    for (const rootKey of readableOffline) {
      queryClient.setQueryDefaults([rootKey], { gcTime: sevenDays });
    }
  },
  forget: async (): Promise<void> => {
    await persister.removeClient();
  },
  loadedAt: (queryClient: QueryClient): Date | undefined => {
    const loads = queryClient
      .getQueryCache()
      .getAll()
      .filter((query) => isReadableOffline(query) && query.state.status === "success")
      .map((query) => query.state.dataUpdatedAt);
    return loads.length === 0 ? undefined : new Date(Math.max(...loads));
  },
};
