import { type QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { anInvitationLookup, anOwner, authHandlers } from "../authHandlers";
import { authMutations } from "../authMutations";
import { authQueries } from "../authQueries";

test("accepting marks the looked-up Invitation without asking again", async () => {
  server.use(
    authHandlers.acceptsInvitation("c1"),
    authHandlers.looksUpInvitation(anInvitationLookup({ status: "accepted" })),
  );
  const queryClient = createTestQueryClient();
  const lookup = authQueries.invitationLookup("the-token").queryKey;
  queryClient.setQueryData(lookup, anInvitationLookup());
  const { result } = renderMutation(queryClient, authMutations.acceptInvitation(queryClient));
  const shown = renderHook(() => useQuery({ ...authQueries.invitationLookup("the-token"), staleTime: Infinity }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  await result.current.mutateAsync("the-token");

  expect(queryClient.getQueryState(lookup)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryData(lookup)).toEqual(anInvitationLookup());
  shown.unmount();
});

test.each([
  [
    "creating an Invitation",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, authMutations.createInvitation(queryClient)).result.current.mutateAsync(),
  ],
  [
    "creating a Cabinet Invitation",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, authMutations.createCabinetInvitation(queryClient)).result.current.mutateAsync("c1"),
  ],
  [
    "withdrawing an Invitation",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, authMutations.withdrawInvitation(queryClient)).result.current.mutateAsync("abc"),
  ],
  [
    "accepting an Invitation",
    (queryClient: QueryClient) =>
      renderMutation(queryClient, authMutations.acceptInvitation(queryClient)).result.current.mutateAsync("the-token"),
  ],
])("%s marks only what it changed", async (_, change) => {
  server.use(
    authHandlers.createsInvitation(),
    authHandlers.withdrawsInvitation(),
    authHandlers.acceptsInvitation("c1"),
  );
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.me().queryKey, anOwner());

  await change(queryClient);

  expect(queryClient.getQueryState(authQueries.me().queryKey)?.isInvalidated).toBe(false);
});

test("accepting marks the Cabinets and the received Invitations", async () => {
  server.use(authHandlers.acceptsInvitation("c1"));
  const queryClient = createTestQueryClient();
  const marked = [["cabinets", "list"] as const, authQueries.receivedInvitations().queryKey];
  for (const queryKey of marked) {
    queryClient.setQueryData(queryKey, []);
  }
  const { result } = renderMutation(queryClient, authMutations.acceptInvitation(queryClient));

  await result.current.mutateAsync("the-token");

  expect(marked.map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated)).toEqual([true, true]);
});
