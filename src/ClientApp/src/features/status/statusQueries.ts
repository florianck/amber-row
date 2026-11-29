import { queryOptions } from "@tanstack/react-query";
import { statusApi } from "../../apiClient/apiClient";

const all = ["status"] as const;

export const statusQueries = {
  all,
  current: () =>
    queryOptions({
      queryKey: [...all, "current"] as const,
      queryFn: async ({ signal }) => (await statusApi.getStatus({ signal })).data,
    }),
};
