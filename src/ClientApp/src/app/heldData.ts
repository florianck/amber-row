import type { Query, QueryCacheNotifyEvent, QueryClient, QueryKey } from "@tanstack/react-query";
import { AppError, whenSignedOut } from "../apiClient/appError";
import { authQueries } from "../features/auth/authQueries";
import { bottleQueries } from "../features/bottles/bottleQueries";
import { cabinetQueries } from "../features/cabinets/cabinetQueries";
import { tastingQueries } from "../features/tastings/tastingQueries";
import { outdated } from "../state/changes";
import { forgetOpenedCabinet } from "../state/lastOpenedCabinet";
import { forgetShownDram } from "../state/lastShownDram";
import { offlineCache } from "../state/offlineCache";

type CachedQuery = Pick<Query, "getObserversCount" | "queryKey">;

const ownersData = new Set<unknown>(["autofill", "bottles", "cabinets", "tastings"]);

function isMe({ queryKey }: { queryKey: QueryKey }): boolean {
  const [rootKey, name] = authQueries.me().queryKey;
  return queryKey[0] === rootKey && queryKey[1] === name;
}

function holdsOwnersData(queryClient: QueryClient): boolean {
  return queryClient
    .getQueryCache()
    .getAll()
    .some((query) => ownersData.has(query.queryKey[0]) && query.state.data !== undefined);
}

function followTheSession(queryClient: QueryClient, reload: () => void): (event: QueryCacheNotifyEvent) => void {
  const me = authQueries.me();
  let heldFor: string | undefined;

  whenSignedOut(() => {
    queryClient.query({ ...me, staleTime: 0 }).catch(() => null);
  });

  async function letGo(): Promise<void> {
    forgetOpenedCabinet();
    forgetShownDram();
    queryClient.removeQueries({ predicate: (query) => !isMe(query) });
    await offlineCache.forget();
    reload();
  }

  return (event) => {
    if (event.type === "removed") {
      heldFor = undefined;
      return;
    }
    const owner = queryClient.getQueryData(me.queryKey);
    if (event.type !== "updated" || event.action.type !== "success" || owner === undefined) {
      return;
    }
    const before = heldFor;
    heldFor = owner?.id;
    const holdsAnotherOwnersData =
      owner === null
        ? before !== undefined || holdsOwnersData(queryClient)
        : before !== undefined && before !== owner.id;
    if (holdsAnotherOwnersData) {
      void letGo();
    }
  };
}

function isGone(event: QueryCacheNotifyEvent): boolean {
  return (
    event.type === "updated" &&
    event.action.type === "error" &&
    event.query.state.data !== undefined &&
    event.action.error instanceof AppError &&
    event.action.error.status === 404
  );
}

async function removeWhatIsGone(queryClient: QueryClient, query: CachedQuery, reload: () => void): Promise<void> {
  const shown = query.getObserversCount() > 0;
  queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
  await Promise.all([
    outdated(queryClient, { queryKey: cabinetQueries.lists() }),
    outdated(queryClient, { queryKey: bottleQueries.lists() }),
    outdated(queryClient, { queryKey: tastingQueries.lists() }),
    outdated(queryClient, { queryKey: tastingQueries.details() }),
  ]);
  if (shown) {
    reload();
  }
}

export function watchHeldData(queryClient: QueryClient, reload: () => void): void {
  const sessionChanged = followTheSession(queryClient, reload);
  queryClient.getQueryCache().subscribe((event) => {
    if (isMe(event.query)) {
      sessionChanged(event);
    } else if (isGone(event)) {
      void removeWhatIsGone(queryClient, event.query, reload);
    }
  });
}
