import { queryOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { freshFor } from "../../state/freshness";

const all = ["cabinets"] as const;
const halfAMinute = 30_000;
const fiveMinutes = 5 * 60_000;
const lists = () => [...all, "list"] as const;
const details = () => [...all, "detail"] as const;

const list = () =>
  queryOptions({
    queryKey: lists(),
    queryFn: ({ signal }) => callApi(cabinetsApi.listCabinets({ signal })),
    staleTime: freshFor(fiveMinutes),
  });

export const cabinetQueries = {
  all,
  lists,
  details,
  list,
  detail: (id: string) =>
    queryOptions({
      ...list(),
      select: (cabinets) => cabinets.find((cabinet) => cabinet.id === id) ?? null,
    }),
  members: (id: string) =>
    queryOptions({
      queryKey: [...details(), id, "members"] as const,
      queryFn: ({ signal }) => callApi(cabinetsApi.listCabinetMembers(id, { signal })),
      staleTime: freshFor(halfAMinute),
      refetchOnWindowFocus: true,
    }),
};
