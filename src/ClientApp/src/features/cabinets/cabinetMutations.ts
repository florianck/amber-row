import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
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
};
