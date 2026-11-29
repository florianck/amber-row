import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Credentials, FirstOwnerRegistration, PasswordReset } from "../../apiClient/generated/data-contracts";
import { authQueries } from "./authQueries";

async function startSession(queryClient: QueryClient): Promise<void> {
  queryClient.removeQueries();
  await queryClient.query(authQueries.me());
}

export const authMutations = {
  register: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (registration: FirstOwnerRegistration) => callApi(authApi.register(registration)),
      onSuccess: () => startSession(queryClient),
      // The response carries the recovery code, which must not outlive the screen that shows it.
      gcTime: 0,
    }),
  signIn: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: (credentials: Credentials) => callApi(authApi.signIn(credentials)),
      onSuccess: () => startSession(queryClient),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationFn: (reset: PasswordReset) => callApi(authApi.resetPassword(reset)),
      // The response carries the new recovery code, which must not outlive the screen that shows it.
      gcTime: 0,
    }),
  signOut: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: () => callApi(authApi.signOut()),
      onSuccess: () => {
        queryClient.clear();
      },
    }),
};
