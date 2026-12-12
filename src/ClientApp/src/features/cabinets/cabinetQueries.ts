import { queryOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";

const all = ["cabinets"] as const;
const lists = () => [...all, "list"] as const;
const details = () => [...all, "detail"] as const;

export const cabinetQueries = {
  all,
  lists,
  list: () =>
    queryOptions({
      queryKey: lists(),
      queryFn: ({ signal }) => callApi(cabinetsApi.listCabinets({ signal })),
    }),
  details,
  detail: (id: string) =>
    queryOptions({
      queryKey: [...details(), id] as const,
      queryFn: ({ signal }) => callApi(cabinetsApi.getCabinet(id, { signal })),
    }),
  members: (id: string) =>
    queryOptions({
      queryKey: [...details(), id, "members"] as const,
      queryFn: ({ signal }) => callApi(cabinetsApi.listCabinetMembers(id, { signal })),
    }),
};
