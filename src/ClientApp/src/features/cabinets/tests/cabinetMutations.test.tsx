import { type QueryClient, QueryClientProvider, type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetMutations } from "../cabinetMutations";
import { cabinetQueries } from "../cabinetQueries";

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

test("creating a Cabinet caches it and refetches the list that now holds it", async () => {
  const home = aCabinet({ id: "c1", name: "Zuhause" });
  server.use(cabinetHandlers.createsAsNamed("c1"), cabinetHandlers.list([home]));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);
  const { result } = renderMutation(queryClient, cabinetMutations.create(queryClient));

  await expect(result.current.mutateAsync("Zuhause")).resolves.toEqual(home);

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(home);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
});

test("a refused Cabinet changes nothing cached", async () => {
  server.use(cabinetHandlers.refusesCreation("cabinets.name-required"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);
  const { result } = renderMutation(queryClient, cabinetMutations.create(queryClient));

  await expect(result.current.mutateAsync(" ")).rejects.toMatchObject({ code: "cabinets.name-required" });

  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(false);
});
