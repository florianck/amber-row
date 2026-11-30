import { queryOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";

const all = ["bottles"] as const;
const lists = () => [...all, "list"] as const;
const details = () => [...all, "detail"] as const;

export const bottleQueries = {
  all,
  lists,
  list: (cabinetId: string) =>
    queryOptions({
      queryKey: [...lists(), cabinetId] as const,
      queryFn: ({ signal }) => callApi(bottlesApi.listBottles(cabinetId, { signal })),
    }),
  details,
  detail: (id: string) =>
    queryOptions({
      queryKey: [...details(), id] as const,
      queryFn: ({ signal }) => callApi(bottlesApi.getBottle(id, { signal })),
    }),
};
