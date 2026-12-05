import type { QueryClient, QueryExecuteOptions, QueryKey } from "@tanstack/react-query";

export function cachedFirst<Data, Key extends QueryKey>(
  queryClient: QueryClient,
  options: QueryExecuteOptions<Data, Error, Data, Data, Key>,
): Promise<Data> {
  const cached = queryClient.getQueryState<Data>(options.queryKey);
  const loaded = queryClient.query(options);
  if (cached?.data === undefined || cached.isInvalidated) {
    return loaded;
  }
  loaded.catch(() => null);
  return Promise.resolve(cached.data);
}
