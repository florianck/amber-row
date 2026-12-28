import { type Query, type QueryClient, defaultShouldDehydrateQuery, onlineManager } from "@tanstack/react-query";
import type { PersistedClient, Persister, PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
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

function followTheBrowsersConnection(beforeOnline: () => Promise<void>): void {
  onlineManager.setEventListener((setOnline) => {
    let connected = navigator.onLine;
    const online = () => {
      connected = true;
      void onceAsked();
    };
    const onceAsked = async () => {
      await beforeOnline();
      setOnline(connected);
    };
    const offline = () => {
      connected = false;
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

const theDevice = createStore("amber-row", "offline-cache");
const storageKey = "REACT_QUERY_OFFLINE_CACHE";
const pauseBetweenWrites = 1000;

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, milliseconds);
  });
}

function writesToTheDevice() {
  let next: PersistedClient | undefined;
  let writing: Promise<void> | undefined;
  async function writeUntilNothingIsLeft(): Promise<void> {
    while (next !== undefined) {
      const client = next;
      next = undefined;
      await set(storageKey, JSON.stringify(client), theDevice).catch(() => null);
      if (next !== undefined) {
        await wait(pauseBetweenWrites);
      }
    }
    writing = undefined;
  }
  return {
    write: (client: PersistedClient): Promise<void> => {
      next = client;
      writing ??= writeUntilNothingIsLeft();
      return writing;
    },
    settled: async (): Promise<void> => {
      let current = writing;
      while (current !== undefined) {
        await current;
        current = writing;
      }
    },
    dropPending: (): void => {
      next = undefined;
    },
  };
}

const writes = writesToTheDevice();

function isPersistedClient(stored: unknown): stored is PersistedClient {
  return typeof stored === "object" && stored !== null && "timestamp" in stored && "clientState" in stored;
}

async function forget(): Promise<void> {
  writes.dropPending();
  await writes.settled();
  await del(storageKey, theDevice);
}

const persister: Persister = {
  persistClient: writes.write,
  restoreClient: async () => {
    const stored = await get<string>(storageKey, theDevice);
    const restored: unknown = stored === undefined ? undefined : JSON.parse(stored);
    return isPersistedClient(restored) ? restored : undefined;
  },
  removeClient: forget,
};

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
  keepReadableOffline: (
    queryClient: QueryClient,
    beforeOnline: () => Promise<void> = () => Promise.resolve(),
  ): void => {
    followTheBrowsersConnection(beforeOnline);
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
  forget,
  written: (): Promise<void> => writes.settled(),
  loadedAt: (queryClient: QueryClient): Date | undefined => {
    const loads = queryClient
      .getQueryCache()
      .getAll()
      .filter((query) => isReadableOffline(query) && query.state.status === "success")
      .map((query) => query.state.dataUpdatedAt);
    return loads.length === 0 ? undefined : new Date(Math.max(...loads));
  },
};
