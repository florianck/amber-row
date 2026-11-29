import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Credentials, FirstOwnerRegistration } from "../../apiClient/generated/data-contracts";
import { authQueries } from "./authQueries";

async function startSession(queryClient: QueryClient): Promise<void> {
  queryClient.removeQueries();
  await queryClient.query(authQueries.me());
}

export const authMutations = {
  register: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: ["auth", "register"],
      mutationFn: (registration: FirstOwnerRegistration) => callApi(authApi.register(registration)),
      onSuccess: () => startSession(queryClient),
      // The response carries the recovery code, which must not outlive the screen that shows it.
      gcTime: 0,
    }),
  signIn: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: ["auth", "sign-in"],
      mutationFn: (credentials: Credentials) => callApi(authApi.signIn(credentials)),
      onSuccess: () => startSession(queryClient),
    }),
  signOut: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: ["auth", "sign-out"],
      mutationFn: () => callApi(authApi.signOut()),
      onSuccess: () => {
        queryClient.clear();
      },
    }),
};
