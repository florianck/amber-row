import { queryOptions } from "@tanstack/react-query";
import { autofillApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";

const all = ["autofill"] as const;

export const autofillQueries = {
  all,
  allowance: () =>
    queryOptions({
      queryKey: [...all, "allowance"] as const,
      queryFn: ({ signal }) => callApi(autofillApi.getAutofillAllowance({ signal })),
    }),
};
