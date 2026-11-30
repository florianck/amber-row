import { type QueryClient, QueryClientProvider, type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aRegistration, anOwner, authHandlers } from "../authHandlers";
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

test("registering starts the new Owner's session like signing in", async () => {
  server.use(authHandlers.registers(), authHandlers.signedIn(anOwner({ username: "niko" })));
  const queryClient = aClientWithThePreviousOwnersQueries();
  const { result } = renderMutation(queryClient, authMutations.register(queryClient));

  await expect(result.current.mutateAsync(registration)).resolves.toEqual(aRegistration());

  expect(queryClient.getQueryData(previousOwnersCabinets)).toBeUndefined();
  expect(queryClient.getQueryData(authQueries.me().queryKey)).toEqual(anOwner({ username: "niko" }));
});

test("the recovery code is never kept in the cache once its screen is gone", async () => {
  const recoveryCode = "7KQ2M-X9D4P-HT3VW-R8N6B";
  server.use(authHandlers.registers(aRegistration({ recoveryCode })), authHandlers.signedIn());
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

test("signing out ends the session on the server and clears the whole cache", async () => {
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

  expect(queryClient.getQueryCache().getAll()).toEqual([]);
  expect(signedOut).toBe(true);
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
