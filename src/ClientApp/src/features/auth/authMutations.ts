import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Credentials, Owner, OwnerRegistration, PasswordReset } from "../../apiClient/generated/data-contracts";
import { answered, outdated } from "../../state/changes";
import { forgetOpenedCabinet } from "../../state/lastOpenedCabinet";
import { forgetShownDram } from "../../state/lastShownDram";
import { offlineCache } from "../../state/offlineCache";
import { cabinetQueries } from "../cabinets/cabinetQueries";
import { authQueries } from "./authQueries";

async function forgetThePreviousOwner(): Promise<void> {
  forgetOpenedCabinet();
  forgetShownDram();
  await offlineCache.forget();
}

async function removePreviousSession(queryClient: QueryClient): Promise<void> {
  queryClient.removeQueries();
  await forgetThePreviousOwner();
}

async function askWhoSignedIn(queryClient: QueryClient): Promise<void> {
  await removePreviousSession(queryClient);
  await queryClient.query(authQueries.me());
}

async function startSessionOf(queryClient: QueryClient, owner: Owner): Promise<void> {
  await removePreviousSession(queryClient);
  await answered(queryClient, authQueries.me().queryKey, owner);
}

async function endSession(queryClient: QueryClient): Promise<void> {
  queryClient.clear();
  await forgetThePreviousOwner();
  await answered(queryClient, authQueries.me().queryKey, null);
}

const forgetTheSecretOnceItsScreenIsGone = 0;

export const authMutations = {
  register: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (registration: OwnerRegistration) => callApi(authApi.register(registration)),
      onSuccess: ({ owner }) => startSessionOf(queryClient, owner),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  signIn: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (credentials: Credentials) => callApi(authApi.signIn(credentials)),
      onSuccess: () => askWhoSignedIn(queryClient),
    }),
  createInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: () => callApi(authApi.createInvitation()),
      onSuccess: () => outdated(queryClient, { queryKey: authQueries.invitations().queryKey }),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  createCabinetInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (cabinetId: string) => callApi(authApi.createInvitation({ cabinetId })),
      onSuccess: () => outdated(queryClient, { queryKey: authQueries.invitations().queryKey }),
      gcTime: forgetTheSecretOnceItsScreenIsGone,
    }),
  acceptInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (invitationToken: string) => callApi(authApi.acceptInvitation({ invitationToken })),
      onSuccess: (_accepted, invitationToken) =>
        Promise.all([
          outdated(queryClient, { queryKey: cabinetQueries.lists() }),
          outdated(queryClient, { queryKey: authQueries.receivedInvitations().queryKey }),
          // Asked again at once, the looked-up Invitation would read "already used" before the Cabinet opens.
          outdated(queryClient, {
            queryKey: authQueries.invitationLookup(invitationToken).queryKey,
            refetchType: "none",
          }),
        ]),
    }),
  withdrawInvitation: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (id: string) => callApi(authApi.withdrawInvitation(id)),
      onSettled: () => outdated(queryClient, { queryKey: authQueries.invitations().queryKey }),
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
