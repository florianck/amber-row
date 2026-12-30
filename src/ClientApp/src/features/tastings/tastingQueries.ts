import { queryOptions } from "@tanstack/react-query";
import { tastingsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { freshFor } from "../../state/freshness";

const all = ["tastings"] as const;
const halfAMinute = 30_000;
const aMinute = 60_000;
const fiveMinutes = 5 * 60_000;
const lists = () => [...all, "list"] as const;
const details = () => [...all, "detail"] as const;

export const tastingQueries = {
  all,
  lists,
  list: (cabinetId: string) =>
    queryOptions({
      queryKey: [...lists(), cabinetId] as const,
      queryFn: ({ signal }) => callApi(tastingsApi.listTastings(cabinetId, { signal })),
      staleTime: freshFor(halfAMinute),
      refetchOnWindowFocus: true,
    }),
  details,
  detail: (id: string) =>
    queryOptions({
      queryKey: [...details(), id] as const,
      queryFn: ({ signal }) => callApi(tastingsApi.getTasting(id, { signal })),
      staleTime: freshFor(aMinute),
      refetchOnWindowFocus: true,
    }),
  allowance: () =>
    queryOptions({
      queryKey: [...all, "allowance"] as const,
      queryFn: ({ signal }) => callApi(tastingsApi.getTastingAllowance({ signal })),
      staleTime: freshFor(fiveMinutes),
    }),
};
