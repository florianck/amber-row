import { queryOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { freshFor } from "../../state/freshness";

const all = ["bottles"] as const;
const halfAMinute = 30_000;
const aMinute = 60_000;
const lists = () => [...all, "list"] as const;
const details = () => [...all, "detail"] as const;

export const bottleQueries = {
  all,
  lists,
  list: (cabinetId: string) =>
    queryOptions({
      queryKey: [...lists(), cabinetId] as const,
      queryFn: ({ signal }) => callApi(bottlesApi.listBottles(cabinetId, { signal })),
      staleTime: freshFor(halfAMinute),
      refetchOnWindowFocus: true,
    }),
  details,
  detail: (id: string) =>
    queryOptions({
      queryKey: [...details(), id] as const,
      queryFn: ({ signal }) => callApi(bottlesApi.getBottle(id, { signal })),
      staleTime: freshFor(aMinute),
      refetchOnWindowFocus: true,
    }),
};
