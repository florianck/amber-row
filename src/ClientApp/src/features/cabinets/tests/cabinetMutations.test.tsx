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

test("renaming a Cabinet caches the new name and refetches the lists", async () => {
  const renamed = aCabinet({ id: "c1", name: "Werkstatt" });
  server.use(cabinetHandlers.renamesAsNamed());
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, aCabinet({ id: "c1", name: "Büro" }));
  queryClient.setQueryData(cabinetQueries.list().queryKey, [aCabinet({ id: "c1", name: "Büro" })]);
  const { result } = renderMutation(queryClient, cabinetMutations.rename(queryClient));

  await expect(result.current.mutateAsync({ id: "c1", name: "Werkstatt" })).resolves.toEqual(renamed);

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(renamed);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
});

test("a refused rename keeps the cached name", async () => {
  const office = aCabinet({ id: "c1", name: "Büro" });
  server.use(cabinetHandlers.refusesRename("c1", "cabinets.name-too-long"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinetQueries.detail("c1").queryKey, office);
  queryClient.setQueryData(cabinetQueries.list().queryKey, [office]);
  const { result } = renderMutation(queryClient, cabinetMutations.rename(queryClient));

  await expect(result.current.mutateAsync({ id: "c1", name: "x".repeat(41) })).rejects.toMatchObject({
    code: "cabinets.name-too-long",
  });

  expect(queryClient.getQueryData(cabinetQueries.detail("c1").queryKey)).toEqual(office);
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(false);
});
