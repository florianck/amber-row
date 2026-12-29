import { type QueryClient, QueryClientProvider, type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aCreatedInvitation, aRegistration, anInvitation, anOwner, authHandlers } from "../authHandlers";
import { authMutations } from "../authMutations";
import { authQueries } from "../authQueries";

const credentials = { username: "niko", password: "correct horse battery" };
const registration = { ...credentials, bootstrapCode: "the bootstrap code" };
const previousOwnersCabinets = ["status", "cabinets of florian"] as const;

function aClientWithThePreviousOwnersQueries() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.me().queryKey, anOwner({ username: "florian" }));
  queryClient.setQueryData(previousOwnersCabinets, ["Zuhause"]);
  return queryClient;
}

function expectNobodyAndNothingElse(queryClient: QueryClient) {
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toBeNull();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
}

function renderMutation<Data, Variables>(
  queryClient: QueryClient,
  options: UseMutationOptions<Data, Error, Variables>,
) {
  return renderHook(() => useMutation(options), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

test("signing in drops every query of the previous Owner and fetches the new me", async () => {
  server.use(authHandlers.signsIn(), authHandlers.signedIn(anOwner({ username: "niko" })));
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.signIn(queryClient));

  await result.current.mutateAsync(credentials);

  expect(queryClient.getQueryData(previousOwnersCabinets)).toBeUndefined();
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "niko" }));
});

test("a refused sign-in keeps everything as it was", async () => {
  server.use(authHandlers.refusesSignIn());
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.signIn(queryClient));

  await expect(result.current.mutateAsync(credentials)).rejects.toMatchObject({ code: "auth.credentials-wrong" });

  expect(queryClient.getQueryData(previousOwnersCabinets)).toEqual(["Zuhause"]);
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "florian" }));
});

test("registering knows the Owner without asking", async () => {
  server.use(authHandlers.registers(aRegistration({ owner: anOwner({ username: "niko" }) })));
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.register(queryClient));

  await expect(result.current.mutateAsync(registration)).resolves.toMatchObject({ owner: { username: "niko" } });

  expect(queryClient.getQueryData(previousOwnersCabinets)).toBeUndefined();
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "niko" }));
});

test("the recovery code is never kept in the cache once its screen is gone", async () => {
  const recoveryCode = "7KQ2M-X9D4P-HT3VW-R8N6B";
  server.use(authHandlers.registers(aRegistration({ recoveryCode })));
  const queryClient = createTestQueryClient();
  const { result, unmount } = renderMutation(queryClient, authMutations.register(queryClient));
  await result.current.mutateAsync(registration);

  unmount();

  expect(
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state),
    ),
  ).not.toContain(recoveryCode);
  await waitFor(() => {
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
  });
});

test("after signing out nobody is signed in, without asking, and nothing else is cached", async () => {
  let signedOut = false;
  server.use(
    http.post("*/api/auth/sign-out", () => {
      signedOut = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.signOut(queryClient));

  await result.current.mutateAsync();

  expectNobodyAndNothingElse(queryClient);
  expect(signedOut).toBe(true);
});

test("registering with an Invitation sends its token instead of a bootstrap code", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/register", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(aRegistration());
    }),
  );
  const queryClient = createTestQueryClient();
  const { result } = renderMutation(queryClient, authMutations.register(queryClient));

  await result.current.mutateAsync({ ...credentials, invitationToken: "the-token" });

  expect(sent).toEqual({ ...credentials, invitationToken: "the-token" });
});

test("creating an Invitation marks the list stale and forgets its token once its screen is gone", async () => {
  const token = "q8Zt3XwR7mN2vB5kL9pQ1g";
  server.use(authHandlers.createsInvitation(aCreatedInvitation({ token })));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.invitations().queryKey, []);
  const { result, unmount } = renderMutation(queryClient, authMutations.createInvitation(queryClient));

  await expect(result.current.mutateAsync()).resolves.toEqual(aCreatedInvitation({ token }));

  expect(queryClient.getQueryState(authQueries.invitations().queryKey)?.isInvalidated).toBe(true);
  unmount();
  await waitFor(() => {
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
  });
});

test("a password reset keeps the session and the cache as they were and never caches the new code", async () => {
  const recoveryCode = "Q4ZT8-2MHXK-9VB3D-W6NRF";
  server.use(authHandlers.resetsPassword(recoveryCode));
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result, unmount } = renderMutation(queryClient, authMutations.resetPassword());

  await expect(
    result.current.mutateAsync({
      username: "niko",
      recoveryCode: "7KQ2M-X9D4P-HT3VW-R8N6B",
      newPassword: "x".repeat(12),
    }),
  ).resolves.toEqual({ recoveryCode });
  unmount();

  expect(queryClient.getQueryData(previousOwnersCabinets)).toEqual(["Zuhause"]);
  await waitFor(() => {
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
  });
});

test("withdrawing an Invitation withdraws exactly that one and marks the list stale", async () => {
  let withdrawn = "";
  server.use(
    http.delete("*/api/auth/invitations/:id", ({ params }) => {
      withdrawn = String(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.invitations().queryKey, [anInvitation({ id: "abc" })]);
  const { result } = renderMutation(queryClient, authMutations.withdrawInvitation(queryClient));

  await result.current.mutateAsync("abc");

  expect(withdrawn).toBe("abc");
  expect(queryClient.getQueryState(authQueries.invitations().queryKey)?.isInvalidated).toBe(true);
});

test("a refused withdrawal still marks the list stale, as it has changed meanwhile", async () => {
  server.use(authHandlers.refusesWithdrawal());
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.invitations().queryKey, [anInvitation()]);
  const { result } = renderMutation(queryClient, authMutations.withdrawInvitation(queryClient));

  await expect(result.current.mutateAsync("abc")).rejects.toMatchObject({ code: "auth.invitation-not-open" });

  expect(queryClient.getQueryState(authQueries.invitations().queryKey)?.isInvalidated).toBe(true);
});

test("deleting the account sends the typed username and then clears the whole cache", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/auth/account-deletion", async ({ request }) => {
      sent = await request.json();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.deleteAccount(queryClient));

  await result.current.mutateAsync("florian");

  expect(sent).toEqual({ username: "florian" });
  expectNobodyAndNothingElse(queryClient);
});

test("a refused account deletion keeps everything as it was", async () => {
  server.use(authHandlers.refusesAccountDeletion());
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.deleteAccount(queryClient));

  await expect(result.current.mutateAsync("Florian")).rejects.toMatchObject({ code: "auth.deletion-not-confirmed" });

  expect(queryClient.getQueryData(previousOwnersCabinets)).toEqual(["Zuhause"]);
});
