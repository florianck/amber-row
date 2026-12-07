import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Bottle, Member } from "../../apiClient/generated/data-contracts";
import { forgetOpenedCabinet } from "../../state/lastOpenedCabinet";
import { bottleQueries } from "../bottles/bottleQueries";
import { menuQueries } from "../menus/menuQueries";
import { cabinetQueries } from "./cabinetQueries";

interface Renaming {
  id: string;
  name: string;
}

interface EndingMembership {
  cabinetId: string;
  member: Member;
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
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: cabinetQueries.lists() }),
          queryClient.invalidateQueries({ queryKey: menuQueries.detail(cabinet.id).queryKey }),
        ]);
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
  endMembership: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, member }: EndingMembership) =>
        callApi(cabinetsApi.endCabinetMembership(cabinetId, member.ownerId)),
      onSuccess: async (_ended, { cabinetId, member }) => {
        if (!member.isYou) {
          await queryClient.invalidateQueries({ queryKey: cabinetQueries.members(cabinetId).queryKey });
          return;
        }
        forgetCabinet(queryClient, cabinetId);
        forgetOpenedCabinet(cabinetId);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: cabinetQueries.all }),
          queryClient.invalidateQueries({ queryKey: bottleQueries.all }),
        ]);
      },
    }),
};

function forgetCabinet(queryClient: QueryClient, id: string) {
  queryClient.removeQueries({ queryKey: cabinetQueries.detail(id).queryKey });
  queryClient.removeQueries({ queryKey: bottleQueries.list(id).queryKey });
  queryClient.removeQueries({ queryKey: menuQueries.detail(id).queryKey });
  queryClient.removeQueries({ queryKey: menuQueries.link(id).queryKey });
  for (const [queryKey, bottle] of queryClient.getQueriesData<Bottle>({ queryKey: bottleQueries.details() })) {
    if (bottle?.cabinetId === id) {
      queryClient.removeQueries({ queryKey });
    }
  }
}
