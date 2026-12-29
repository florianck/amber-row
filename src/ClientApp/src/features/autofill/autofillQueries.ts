import { queryOptions } from "@tanstack/react-query";
import { autofillApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { freshFor } from "../../state/freshness";

const all = ["autofill"] as const;
const fiveMinutes = 5 * 60_000;

export const autofillQueries = {
  all,
  allowance: () =>
    queryOptions({
      queryKey: [...all, "allowance"] as const,
      queryFn: ({ signal }) => callApi(autofillApi.getAutofillAllowance({ signal })),
      staleTime: freshFor(fiveMinutes),
    }),
};
