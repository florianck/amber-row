import { expect, test } from "vitest";
import { mainPhotoOf, type NewBottlePhotos, newBottlePhotos, noPhotos, storedPhotosOf } from "../newBottlePhotos";

const picked = (state: NewBottlePhotos, ...previews: string[]) =>
  newBottlePhotos(state, { type: "picked", previews, tooMany: false });

const stored = (state: NewBottlePhotos, preview: string, key = `key-of-${preview}`) =>
  newBottlePhotos(state, { type: "stored", preview, key });

function threeStored() {
  return stored(stored(stored(picked(noPhotos, "front", "back", "detail"), "front"), "back"), "detail");
}

test("picked photos each get their own uploading slot, in the order picked", () => {
  const state = picked(noPhotos, "front", "back");

  expect(state.photos).toEqual([
    { status: "uploading", preview: "front" },
    { status: "uploading", preview: "back" },
  ]);
  expect(state.tooMany).toBe(false);
});

test("a Bottle has at most three slots; photos picked beyond them are refused with a notice", () => {
  const state = newBottlePhotos(picked(noPhotos, "front", "back"), {
    type: "picked",
    previews: ["detail", "fourth"],
    tooMany: true,
  });

  expect(state.photos.map((photo) => photo.preview)).toEqual(["front", "back", "detail"]);
  expect(state.tooMany).toBe(true);
});

test("each slot settles on its own as stored or refused", () => {
  const state = newBottlePhotos(stored(picked(noPhotos, "front", "label.pdf"), "front", "k1"), {
    type: "refused",
    preview: "label.pdf",
    problem: "photo.unsupportedFormat",
  });

  expect(state.photos).toEqual([
    { status: "stored", preview: "front", key: "k1" },
    { status: "refused", preview: "label.pdf", problem: "photo.unsupportedFormat" },
  ]);
});

test("an answer for a slot that is gone or already settled changes nothing", () => {
  const state = stored(picked(noPhotos, "front"), "front", "k1");

  expect(stored(state, "front", "k2")).toBe(state);
  expect(stored(state, "elsewhere")).toBe(state);
  expect(newBottlePhotos(state, { type: "refused", preview: "front", problem: "photo.tooLarge" })).toBe(state);
});

test("the first stored photo is the Main Photo until the Owner stars another", () => {
  const uploadingFirst = stored(picked(noPhotos, "front", "back"), "back");
  const state = threeStored();

  expect(mainPhotoOf(noPhotos)).toBeNull();
  expect(mainPhotoOf(uploadingFirst)).toBe("back");
  expect(mainPhotoOf(state)).toBe("front");
  expect(mainPhotoOf(newBottlePhotos(state, { type: "starred", preview: "detail" }))).toBe("detail");
});

test("only a stored photo can be starred", () => {
  const state = picked(stored(picked(noPhotos, "front"), "front"), "back");

  expect(newBottlePhotos(state, { type: "starred", preview: "back" })).toBe(state);
});

test("removing the Main Photo promotes the next stored photo", () => {
  const starred = newBottlePhotos(threeStored(), { type: "starred", preview: "back" });

  const removed = newBottlePhotos(starred, { type: "removed", preview: "back" });

  expect(removed.photos.map((photo) => photo.preview)).toEqual(["front", "detail"]);
  expect(mainPhotoOf(removed)).toBe("front");
  expect(mainPhotoOf(newBottlePhotos(removed, { type: "removed", preview: "front" }))).toBe("detail");
});

test("a photo removed and picked again is not starred any more", () => {
  const starred = newBottlePhotos(threeStored(), { type: "starred", preview: "back" });

  const again = stored(picked(newBottlePhotos(starred, { type: "removed", preview: "back" }), "back"), "back");

  expect(mainPhotoOf(again)).toBe("front");
});

test("removing a photo frees its slot and clears the notice", () => {
  const full = newBottlePhotos(threeStored(), { type: "picked", previews: ["fourth"], tooMany: true });

  const removed = newBottlePhotos(full, { type: "removed", preview: "detail" });

  expect(removed.tooMany).toBe(false);
  expect(picked(removed, "fourth").photos.map((photo) => photo.preview)).toEqual(["front", "back", "fourth"]);
});

test("saving sends the stored keys and the Main Photo's key, and leaves refused and uploading photos out", () => {
  const state = newBottlePhotos(
    stored(stored(picked(noPhotos, "front", "label.pdf", "back", "detail"), "front", "k1"), "back", "k3"),
    { type: "refused", preview: "label.pdf", problem: "photo.unsupportedFormat" },
  );

  expect(storedPhotosOf(state)).toEqual({ photos: ["k1", "k3"], mainPhoto: "k1" });
  expect(storedPhotosOf(newBottlePhotos(state, { type: "starred", preview: "back" }))).toEqual({
    photos: ["k1", "k3"],
    mainPhoto: "k3",
  });
  expect(storedPhotosOf(noPhotos)).toEqual({ photos: [], mainPhoto: null });
});

const cropping = (state: NewBottlePhotos, preview: string) => newBottlePhotos(state, { type: "cropping", preview });

const cropped = (state: NewBottlePhotos, preview: string, shown: string) =>
  newBottlePhotos(state, { type: "cropped", preview, shown });

test("a crop puts a stored slot back to uploading with the rendered photo, and once stored swaps its key", () => {
  const state = cropped(cropping(stored(picked(noPhotos, "front"), "front", "k1"), "front"), "front", "crop-1");

  expect(state.photos).toEqual([
    { status: "uploading", preview: "front", shown: "crop-1", replacing: { key: "k1", shown: "front" } },
  ]);
  expect(stored(state, "front", "k2").photos).toEqual([
    { status: "stored", preview: "front", shown: "crop-1", key: "k2" },
  ]);
});

test("a starred photo keeps the Main Photo marker while its crop uploads and after", () => {
  const starred = newBottlePhotos(threeStored(), { type: "starred", preview: "back" });

  const uploading = cropped(cropping(starred, "back"), "back", "crop-1");

  expect(mainPhotoOf(uploading)).toBe("back");
  expect(mainPhotoOf(stored(uploading, "back", "k2"))).toBe("back");
  expect(storedPhotosOf(stored(uploading, "back", "k2"))).toEqual({
    photos: ["key-of-front", "k2", "key-of-detail"],
    mainPhoto: "k2",
  });
});

test("a crop that is refused leaves the slot's previous key and photo and shows why", () => {
  const before = cropped(cropping(stored(picked(noPhotos, "front"), "front", "k1"), "front"), "front", "crop-1");
  const again = cropped(cropping(stored(before, "front", "k2"), "front"), "front", "crop-2");

  const refused = newBottlePhotos(again, { type: "refused", preview: "front", problem: "photo.tooLarge" });

  expect(refused.photos).toEqual([
    { status: "stored", preview: "front", shown: "crop-1", key: "k2", problem: "photo.tooLarge" },
  ]);
  expect(storedPhotosOf(refused)).toEqual({ photos: ["k2"], mainPhoto: "k2" });
  expect(cropping(refused, "front").photos).toEqual([
    { status: "uploading", preview: "front", shown: "crop-1", replacing: { key: "k2", shown: "crop-1" } },
  ]);
});

test("only a stored slot can be cropped, and a rendered crop only lands on a slot being cropped", () => {
  const state = newBottlePhotos(stored(picked(noPhotos, "front", "label.pdf", "back"), "front"), {
    type: "refused",
    preview: "label.pdf",
    problem: "photo.unsupportedFormat",
  });

  expect(cropping(state, "label.pdf")).toBe(state);
  expect(cropping(state, "back")).toBe(state);
  expect(cropped(state, "front", "crop-1")).toBe(state);
  expect(cropped(state, "back", "crop-1")).toBe(state);
});
