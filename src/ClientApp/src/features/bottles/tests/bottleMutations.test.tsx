import { type QueryClient, QueryClientProvider, type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleMutations } from "../bottleMutations";
import { bottleQueries } from "../bottleQueries";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";

function renderMutation<Result, Variables>(
  queryClient: QueryClient,
  options: UseMutationOptions<Result, Error, Variables>,
) {
  return renderHook(() => useMutation(options), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

test("adding a Bottle caches it and refetches only its Cabinet's list", async () => {
  const added = aBottle({ id: "b1", cabinetId: "c1" });
  const received: unknown[] = [];
  server.use(bottleHandlers.adds(added, received));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.add(queryClient));

  await expect(
    result.current.mutateAsync({ cabinetId: "c1", bottle: { name: "Metaxa 12 Stars", spiritCategory: "rum" } }),
  ).resolves.toEqual(added);

  expect(received).toEqual([{ name: "Metaxa 12 Stars", spiritCategory: "rum" }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(added);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
});

test("a refused Bottle changes nothing cached", async () => {
  server.use(bottleHandlers.refusesAdding("c1", "bottles.name-required"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.add(queryClient));

  await expect(
    result.current.mutateAsync({ cabinetId: "c1", bottle: { name: " ", spiritCategory: "rum" } }),
  ).rejects.toMatchObject({ code: "bottles.name-required" });

  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(false);
});

test("replacing a photo uploads it, then caches the Bottle and refetches its Cabinet's list", async () => {
  fakeBrowserPhotos();
  const replaced = aBottle({ id: "b1", cabinetId: "c1", photoUrl: "http://localhost:9000/photos/k2" });
  const received: unknown[] = [];
  server.use(bottleHandlers.storesPhoto("k2"), bottleHandlers.replacesPhoto(replaced, received));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.replacePhoto(queryClient));

  await expect(result.current.mutateAsync({ bottleId: "b1", photo: aPhoto() })).resolves.toEqual(replaced);

  expect(received).toEqual([{ key: "k2" }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(replaced);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
});
