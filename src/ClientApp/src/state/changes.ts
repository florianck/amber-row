import type { InvalidateQueryFilters, QueryClient, QueryKey } from "@tanstack/react-query";

export async function answered(queryClient: QueryClient, queryKey: QueryKey, response: unknown): Promise<void> {
  await queryClient.cancelQueries({ queryKey, exact: true });
  queryClient.setQueryData(queryKey, response);
}

export async function outdated(queryClient: QueryClient, filters: InvalidateQueryFilters): Promise<void> {
  await queryClient.cancelQueries({ ...filters, predicate: (query) => query.state.data !== undefined });
  await queryClient.invalidateQueries(filters);
}
