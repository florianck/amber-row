import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aMenu } from "../../menus/menuHandlers";
import { menuQueries } from "../../menus/menuQueries";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleMutations } from "../bottleMutations";
import { bottleQueries } from "../bottleQueries";
import { fakeBrowserPhotos } from "./fakePhotos";

const front = "0123456789abcdef0123456789abcdef";
const cropped = "fedcba9876543210fedcba9876543210";
const source = `http://localhost:9000/photos/${front}`;

function aCachedCabinet() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1", cabinetId: "c1" }));
  for (const cabinetId of ["c1", "c2"]) {
    queryClient.setQueryData(bottleQueries.list(cabinetId).queryKey, []);
    queryClient.setQueryData(menuQueries.detail(cabinetId).queryKey, aMenu());
  }
  return queryClient;
}

test("cropping a photo uploads the crop as a 3:4 JPEG of at most 2,000 px and replaces the photo by its key", async () => {
  const { encoded } = fakeBrowserPhotos({ width: 4000, height: 3000 });
  const loaded: string[] = [];
  const uploaded: File[] = [];
  const replaced: { key: string; body: unknown }[] = [];
  const changed = aBottle({
    id: "b1",
    cabinetId: "c1",
    photos: [{ key: cropped, url: `http://localhost:9000/photos/${cropped}`, main: true }],
  });
  server.use(
    bottleHandlers.servesPhotos(loaded),
    bottleHandlers.storesPhoto(cropped, uploaded),
    bottleHandlers.replacesPhoto(changed, replaced),
  );
  const queryClient = aCachedCabinet();
  const { result } = renderMutation(queryClient, bottleMutations.cropPhoto(queryClient));

  await expect(
    result.current.mutateAsync({
      bottleId: "b1",
      key: front,
      source,
      crop: { area: { x: 1000, y: 0, width: 2250, height: 3000 }, rotation: 0 },
    }),
  ).resolves.toEqual(changed);

  expect(loaded).toEqual([front]);
  expect(encoded).toEqual([{ width: 1500, height: 2000, quality: 0.85, type: "image/jpeg" }]);
  expect(uploaded.map((photo) => photo.type)).toEqual(["image/jpeg"]);
  expect(replaced).toEqual([{ key: front, body: { key: cropped } }]);
  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(changed);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(bottleQueries.list("c2").queryKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(menuQueries.detail("c2").queryKey)?.isInvalidated).toBe(false);
});

test("a crop the API refuses leaves the cached Bottle, its list and its Menu as they were", async () => {
  fakeBrowserPhotos({ width: 2000, height: 1500 });
  server.use(
    bottleHandlers.servesPhotos(),
    bottleHandlers.storesPhoto(cropped),
    bottleHandlers.refusesPhotoReplacement("b1", "photos.not-found", 404),
  );
  const queryClient = aCachedCabinet();
  const cached = queryClient.getQueryData(bottleQueries.detail("b1").queryKey);
  const { result } = renderMutation(queryClient, bottleMutations.cropPhoto(queryClient));

  await expect(
    result.current.mutateAsync({
      bottleId: "b1",
      key: front,
      source,
      crop: { area: { x: 0, y: 0, width: 1125, height: 1500 }, rotation: 90 },
    }),
  ).rejects.toMatchObject({ code: "photos.not-found" });

  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toBe(cached);
  expect(queryClient.getQueryState(bottleQueries.list("c1").queryKey)?.isInvalidated).toBe(false);
  expect(queryClient.getQueryState(menuQueries.detail("c1").queryKey)?.isInvalidated).toBe(false);
});
