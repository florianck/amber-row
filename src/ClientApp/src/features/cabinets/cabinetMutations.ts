import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Bottle } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "../bottles/bottleQueries";
import { cabinetQueries } from "./cabinetQueries";

interface Renaming {
  id: string;
  name: string;
}

export const cabinetMutations = {
  create: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (name: string) => callApi(cabinetsApi.createCabinet({ name })),
      onSuccess: async (cabinet) => {
        queryClient.setQueryData(cabinetQueries.detail(cabinet.id).queryKey, cabinet);
        await queryClient.invalidateQueries({ queryKey: cabinetQueries.lists() });
      },
    }),
  rename: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ id, name }: Renaming) => callApi(cabinetsApi.renameCabinet(id, { name })),
      onSuccess: async (cabinet) => {
        queryClient.setQueryData(cabinetQueries.detail(cabinet.id).queryKey, cabinet);
        await queryClient.invalidateQueries({ queryKey: cabinetQueries.lists() });
      },
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (id: string) => callApi(cabinetsApi.deleteCabinet(id)),
      onSuccess: async (_deleted, id) => {
        forgetCabinet(queryClient, id);
        await queryClient.invalidateQueries({ queryKey: cabinetQueries.lists() });
      },
    }),
};

function forgetCabinet(queryClient: QueryClient, id: string) {
  queryClient.removeQueries({ queryKey: cabinetQueries.detail(id).queryKey, exact: true });
  queryClient.removeQueries({ queryKey: bottleQueries.list(id).queryKey, exact: true });
  for (const [queryKey, bottle] of queryClient.getQueriesData<Bottle>({ queryKey: bottleQueries.details() })) {
    if (bottle?.cabinetId === id) {
      queryClient.removeQueries({ queryKey, exact: true });
    }
  }
}
