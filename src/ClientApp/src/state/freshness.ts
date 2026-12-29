import { type QueryClient, type QueryExecuteOptions, type QueryKey, onlineManager } from "@tanstack/react-query";

const thisVisitStarted = Date.now();

export function freshFor(milliseconds: number) {
  return ({ state }: { state: { dataUpdatedAt: number } }): number => {
    if (!onlineManager.isOnline()) {
      return Number.POSITIVE_INFINITY;
    }
    return state.dataUpdatedAt < thisVisitStarted ? 0 : milliseconds;
  };
}

export const answeredJustNow = freshFor(5000);

export function askAgain<Loaded, Key extends QueryKey>(
  queryClient: QueryClient,
  options: QueryExecuteOptions<Loaded, Error, Loaded, Loaded, Key>,
): void {
  if (onlineManager.isOnline()) {
    queryClient.query({ ...options, staleTime: answeredJustNow }).catch(() => null);
  }
}
