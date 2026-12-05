import type { QueryClient, QueryExecuteOptions, QueryKey, QueryState } from "@tanstack/react-query";

const thisVisitStarted = Date.now();

function upToDateThisVisit(state: QueryState): boolean {
  return !state.isInvalidated && state.dataUpdatedAt >= thisVisitStarted;
}

export function cachedFirst<Data, Key extends QueryKey>(
  queryClient: QueryClient,
  options: QueryExecuteOptions<Data, Error, Data, Data, Key>,
): Promise<Data> {
  const cached = queryClient.getQueryState<Data>(options.queryKey);
  const loaded = queryClient.query(options);
  if (cached?.data === undefined || !upToDateThisVisit(cached)) {
    return loaded;
  }
  loaded.catch(() => null);
  return Promise.resolve(cached.data);
}
