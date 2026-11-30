import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Credentials, OwnerRegistration, PasswordReset } from "../../apiClient/generated/data-contracts";
import { forgetOpenedCabinet } from "../../state/lastOpenedCabinet";
import { offlineCache } from "../../state/offlineCache";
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

export const authMutations = {
  register: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (registration: OwnerRegistration) => callApi(authApi.register(registration)),
      onSuccess: () => startSession(queryClient),
      // The response carries the recovery code, which must not outlive the screen that shows it.
      gcTime: 0,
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
      // The response carries the Invitation token, which must not outlive the screen that shows it.
      gcTime: 0,
    }),
  withdrawInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (id: string) => callApi(authApi.withdrawInvitation(id)),
      onSettled: () => queryClient.invalidateQueries(authQueries.invitations()),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationFn: (reset: PasswordReset) => callApi(authApi.resetPassword(reset)),
      // The response carries the new recovery code, which must not outlive the screen that shows it.
      gcTime: 0,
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
