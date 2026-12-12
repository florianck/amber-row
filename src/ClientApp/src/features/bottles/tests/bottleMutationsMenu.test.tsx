import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aMenu } from "../../menus/menuHandlers";
import { menuQueries } from "../../menus/menuQueries";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleMutations } from "../bottleMutations";
import { bottleQueries } from "../bottleQueries";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";

test("every change to a Bottle refetches the Menu of its Cabinet and no other", async () => {
  fakeBrowserPhotos();
  const bottle = aBottle({ id: "b1", cabinetId: "c1" });
  server.use(
    bottleHandlers.adds(bottle, []),
    bottleHandlers.edits(bottle, []),
    bottleHandlers.storesPhoto("k2"),
    bottleHandlers.addsPhoto(bottle, []),
    bottleHandlers.marksMainPhoto(bottle, []),
    bottleHandlers.removesPhoto(bottle, []),
  );
  const queryClient = createTestQueryClient();
  const changes = [
    () =>
      renderMutation(queryClient, bottleMutations.add(queryClient)).result.current.mutateAsync({
        cabinetId: "c1",
        bottle: { name: "Metaxa 12 Stars", spiritCategory: "rum" },
      }),
    () =>
      renderMutation(queryClient, bottleMutations.edit(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        cabinetId: "c1",
        changes: { offMenu: true },
      }),
    () =>
      renderMutation(queryClient, bottleMutations.addPhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        photo: aPhoto(),
      }),
    () =>
      renderMutation(queryClient, bottleMutations.markAsMainPhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k2",
      }),
    () =>
      renderMutation(queryClient, bottleMutations.removePhoto(queryClient)).result.current.mutateAsync({
        bottleId: "b1",
        key: "k2",
      }),
  ];

  for (const change of changes) {
    queryClient.setQueryData(menuQueries.detail("c1").queryKey, aMenu());
    queryClient.setQueryData(menuQueries.detail("c2").queryKey, aMenu());
    await change();
    expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(menuQueries.detail("c2").queryKey)?.isInvalidated).toBe(false);
  }
});

test("moving a Bottle refetches the Menus of the Cabinet it left and the one it went to", async () => {
  server.use(bottleHandlers.edits(aBottle({ id: "b1", cabinetId: "c2" }), []));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  for (const cabinetId of ["c1", "c2", "c3"]) {
    queryClient.setQueryData(menuQueries.detail(cabinetId).queryKey, aMenu());
  }
  const { result } = renderMutation(queryClient, bottleMutations.edit(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1", changes: { cabinetId: "c2" } });

  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menuQueries.detail("c2").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menuQueries.detail("c3").queryKey)?.isInvalidated).toBe(false);
});

test("deleting a Bottle refetches the Menu of its Cabinet and no other", async () => {
  server.use(bottleHandlers.deletes("b1"));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(menuQueries.detail("c1").queryKey, aMenu());
  queryClient.setQueryData(menuQueries.detail("c2").queryKey, aMenu());
  const { result } = renderMutation(queryClient, bottleMutations.delete(queryClient));

  await result.current.mutateAsync({ bottleId: "b1", cabinetId: "c1" });

  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menuQueries.detail("c2").queryKey)?.isInvalidated).toBe(false);
});
