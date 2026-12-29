import { queryOptions } from "@tanstack/react-query";
import { statusApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";

const all = ["status"] as const;

export const statusQueries = {
  all,
  current: () =>
    queryOptions({
      queryKey: [...all, "current"] as const,
      queryFn: ({ signal }) => callApi(statusApi.getStatus({ signal })),
      staleTime: "static",
    }),
};
