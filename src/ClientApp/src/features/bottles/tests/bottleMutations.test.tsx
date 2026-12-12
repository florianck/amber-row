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

test("adding a photo uploads it, then caches the Bottle and refetches its Cabinet's list", async () => {
  fakeBrowserPhotos();
  const changed = aBottle({ id: "b1", cabinetId: "c1", photos: [{ key: "k2", url: "u2", main: true }] });
  const received: unknown[] = [];
  server.use(bottleHandlers.storesPhoto("k2"), bottleHandlers.addsPhoto(changed, received));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.addPhoto(queryClient));

  await expect(result.current.mutateAsync({ bottleId: "b1", photo: aPhoto() })).resolves.toEqual(changed);

  expect(received).toEqual([{ key: "k2" }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(changed);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
});

test("starring and removing a photo cache the Bottle and refetch its Cabinet's list", async () => {
  const changed = aBottle({ id: "b1", cabinetId: "c1", photos: [{ key: "k2", url: "u2", main: true }] });
  const starred: unknown[] = [];
  const removed: string[] = [];
  server.use(bottleHandlers.marksMainPhoto(changed, starred), bottleHandlers.removesPhoto(changed, removed));
  const queryClient = createTestQueryClient();
  const changes = [
    () =>
      renderMutation(queryClient, bottleMutations.markAsMainPhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k2",
      }),
    () =>
      renderMutation(queryClient, bottleMutations.removePhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k1",
      }),
  ];

  for (const change of changes) {
    queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
    queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
    queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
    await expect(change()).resolves.toEqual(changed);
    expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(changed);
    expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
  }
  expect(starred).toEqual([{ key: "k2" }]);
  expect(removed).toEqual(["k1"]);
});

test("editing a Bottle caches the edited Bottle and refetches only its Cabinet's list", async () => {
  const edited = aBottle({ id: "b1", cabinetId: "c1", finished: true, onMenu: false });
  const received: unknown[] = [];
  server.use(bottleHandlers.edits(edited, received));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await expect(
    result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { finished: true } }),
  ).resolves.toEqual(edited);

  expect(received).toEqual([{ finished: true }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(edited);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
});

test("a refused edit changes nothing cached", async () => {
  const cached = aBottle({ id: "b1", cabinetId: "c1" });
  server.use(bottleHandlers.refusesEditing("b1", "bottles.not-found", 404));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, cached);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await expect(
    result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { offMenu: true } }),
  ).rejects.toMatchObject({
    code: "bottles.not-found",
  });

  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(cached);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(false);
});

test("moving a Bottle refetches the lists of the Cabinet it left and the one it went to", async () => {
  const moved = aBottle({ id: "b1", cabinetId: "c2" });
  const received: unknown[] = [];
  server.use(bottleHandlers.edits(moved, received));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  for (const cabinetId of ["c1", "c2", "c3"]) {
    queryClient.setQueryData(bottleQueries.list(cabinetId).queryKey, []);
  }
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { cabinetId: "c2" } });

  expect(received).toEqual([{ cabinetId: "c2" }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(moved);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c3").queryKey)?.isInvalidated).toBe(false);
});

test("deleting a Bottle forgets it and refetches its Cabinet's list", async () => {
  const deleted: string[] = [];
  server.use(bottleHandlers.deletes("b1", deleted));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  queryClient.setQueryData(bottleQueries.detail("b2").queryKey, aBottle({ id: "b2", cabinetId: "c1" }));
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.delete(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1" });

  expect(deleted).toEqual(["b1"]);
  expect(queryClient.getQueryState(bottleQueries.detail("b1").queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(bottleQueries.detail("b2").queryKey)).toBeDefined();
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
});

test("a refused deletion changes nothing cached", async () => {
  const cached = aBottle({ id: "b1", cabinetId: "c1" });
  server.use(bottleHandlers.refusesDeletion("b1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, cached);
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.delete(queryClient));

  await expect(result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1" })).rejects.toMatchObject({
    code: "bottles.not-found",
  });

  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(cached);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(false);
});

test("editing a Bottle that was not cached refetches its Cabinet's list", async () => {
  const edited = aBottle({ id: "b1", cabinetId: "c1" });
  server.use(bottleHandlers.edits(edited));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { finished: true } });

  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(edited);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
});

test("moving a Bottle that was not cached still refetches the list of the Cabinet it left", async () => {
  server.use(bottleHandlers.edits(aBottle({ id: "b1", cabinetId: "c2" })));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.list("c1").queryKey, []);
  queryClient.setQueryData(bottleQueries.list("c2").queryKey, []);
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { cabinetId: "c2" } });

  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(true);
});
