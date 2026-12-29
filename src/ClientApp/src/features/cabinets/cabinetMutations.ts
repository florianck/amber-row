import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { cabinetsApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Bottle, Member } from "../../apiClient/generated/data-contracts";
import { answered, outdated } from "../../state/changes";
import { forgetOpenedCabinet } from "../../state/lastOpenedCabinet";
import { authQueries } from "../auth/authQueries";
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
        await answered(queryClient, cabinetQueries.detail(cabinet.id).queryKey, cabinet);
        await outdated(queryClient, { queryKey: cabinetQueries.lists() });
      },
    }),
  rename: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ id, name }: Renaming) => callApi(cabinetsApi.renameCabinet(id, { name })),
      onSuccess: async (cabinet) => {
        await answered(queryClient, cabinetQueries.detail(cabinet.id).queryKey, cabinet);
        await Promise.all([
          outdateCabinetsAndInvitations(queryClient),
          outdated(queryClient, { queryKey: menuQueries.detail(cabinet.id).queryKey }),
        ]);
      },
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (id: string) => callApi(cabinetsApi.deleteCabinet(id)),
      onSuccess: async (_deleted, id) => {
        forgetCabinet(queryClient, id);
        await outdateCabinetsAndInvitations(queryClient);
      },
    }),
  endMembership: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, member }: EndingMembership) =>
        callApi(cabinetsApi.endCabinetMembership(cabinetId, member.ownerId)),
      onSuccess: async (_ended, { cabinetId, member }) => {
        if (!member.isYou) {
          await outdated(queryClient, { queryKey: cabinetQueries.members(cabinetId).queryKey });
          return;
        }
        forgetCabinet(queryClient, cabinetId);
        forgetOpenedCabinet(cabinetId);
        await outdateCabinetsAndInvitations(queryClient);
      },
    }),
};

async function outdateCabinetsAndInvitations(queryClient: QueryClient) {
  await Promise.all([
    outdated(queryClient, { queryKey: cabinetQueries.lists() }),
    outdated(queryClient, { queryKey: authQueries.invitations().queryKey }),
  ]);
}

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
