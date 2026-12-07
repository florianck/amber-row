import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Credentials, OwnerRegistration, PasswordReset } from "../../apiClient/generated/data-contracts";
import { forgetOpenedCabinet } from "../../state/lastOpenedCabinet";
import { offlineCache } from "../../state/offlineCache";
import { cabinetQueries } from "../cabinets/cabinetQueries";
import { authQueries } from "./authQueries";

async function forgetThePreviousOwner(): Promise<void> {
  forgetOpenedCabinet();
  await offlineCache.forget();
}

async function startSession(queryClient: QueryClient): Promise<void> {
  queryClient.removeQueries();
  await forgetThePreviousOwner();
  await queryClient.query(authQueries.me());
}

async function endSession(queryClient: QueryClient): Promise<void> {
  queryClient.clear();
  await forgetThePreviousOwner();
}

const forgetTheSecretOnceItsScreenIsGone = 0;

export const authMutations = {
  register: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (registration: OwnerRegistration) => callApi(authApi.register(registration)),
      onSuccess: () => startSession(queryClient),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  signIn: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (credentials: Credentials) => callApi(authApi.signIn(credentials)),
      onSuccess: () => startSession(queryClient),
    }),
  createInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: () => callApi(authApi.createInvitation()),
      onSuccess: () => queryClient.invalidateQueries(authQueries.invitations()),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  createCabinetInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (cabinetId: string) => callApi(authApi.createInvitation({ cabinetId })),
      onSuccess: () => queryClient.invalidateQueries(authQueries.invitations()),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  acceptInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (invitationToken: string) => callApi(authApi.acceptInvitation({ invitationToken })),
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: cabinetQueries.lists() }),
          queryClient.invalidateQueries(authQueries.receivedInvitations()),
        ]),
    }),
  withdrawInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (id: string) => callApi(authApi.withdrawInvitation(id)),
      onSettled: () => queryClient.invalidateQueries(authQueries.invitations()),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationFn: (reset: PasswordReset) => callApi(authApi.resetPassword(reset)),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  deleteAccount: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (username: string) => callApi(authApi.deleteAccount({ username })),
      onSuccess: () => endSession(queryClient),
    }),
  signOut: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: () => callApi(authApi.signOut()),
      onSuccess: () => endSession(queryClient),
    }),
};
