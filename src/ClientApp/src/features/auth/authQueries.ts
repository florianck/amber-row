import { queryOptions } from "@tanstack/react-query";
import { authApi } from "../../apiClient/apiClient";
import { AppError, callApi } from "../../apiClient/appError";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { freshFor } from "../../state/freshness";

const all = ["auth"] as const;
const halfAMinute = 30_000;
const aMinute = 60_000;
const fiveMinutes = 5 * aMinute;

async function signedInOwner(signal: AbortSignal): Promise<Owner | null> {
  try {
    return await callApi(authApi.getMe({ signal }));
  } catch (error) {
    if (error instanceof AppError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export const authQueries = {
  all,
  me: () =>
    queryOptions({
      queryKey: [...all, "me"] as const,
      queryFn: ({ signal }) => signedInOwner(signal),
      staleTime: freshFor(fiveMinutes),
      gcTime: Number.POSITIVE_INFINITY,
    }),
  invitations: () =>
    queryOptions({
      queryKey: [...all, "invitations"] as const,
      queryFn: ({ signal }) => callApi(authApi.listInvitations({ signal })),
      staleTime: freshFor(halfAMinute),
      refetchOnWindowFocus: true,
    }),
  invitationLookup: (invitationToken: string) =>
    queryOptions({
      queryKey: [...all, "invitationLookup", invitationToken] as const,
      queryFn: () => callApi(authApi.lookUpInvitation({ invitationToken })),
      retry: false,
      staleTime: freshFor(aMinute),
    }),
  receivedInvitations: () =>
    queryOptions({
      queryKey: [...all, "receivedInvitations"] as const,
      queryFn: ({ signal }) => callApi(authApi.listReceivedInvitations({ signal })),
      staleTime: freshFor(fiveMinutes),
    }),
};
