import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../bottleHandlers";
import {
  forgetNewBottlePhotos,
  type NewBottlePhoto,
  removeNewBottlePhoto,
  storedNewBottlePhotos,
  takeNewBottlePhotos,
  useNewBottlePhotos,
  watchNewBottlePhotos,
} from "../newBottlePhotos";
import { aPhoto, fakeBrowserPhotos, firstPhotoSize, racingUploads, storedAs } from "./fakePhotos";

afterEach(forgetNewBottlePhotos);

test("taken photos show at once while each uploads on its own, then the form holds their keys", async () => {
  const { previews } = fakeBrowserPhotos({ jpegSizes: [firstPhotoSize, 700_000] });
  const { handler, answerTheFirst } = racingUploads(storedAs("front"), storedAs("back"));
  server.use(handler);
  const front = aPhoto("front.jpg");
  const back = aPhoto("back.jpg");
  const { result } = renderHook(() => useNewBottlePhotos());

  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhotos([front, back]);
  });
  expect(result.current.photos).toEqual([
    { status: "uploading", preview: "blob:preview-1" },
    { status: "uploading", preview: "blob:preview-2" },
  ]);
  expect(previews).toEqual([front, back]);
  await waitFor(() => {
    expect(result.current.photos).toEqual([
      { status: "uploading", preview: "blob:preview-1" },
      { status: "stored", preview: "blob:preview-2", key: "back" },
    ]);
  });

  answerTheFirst();
  await act(() => taking);

  expect(storedNewBottlePhotos()).toEqual({ photos: ["front", "back"], mainPhoto: "front" });
});

test("photos beyond three are left out with a notice, and only the first three upload", async () => {
  fakeBrowserPhotos();
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("k1", received));
  const { result } = renderHook(() => useNewBottlePhotos());

  await act(() => takeNewBottlePhotos([aPhoto("1.jpg"), aPhoto("2.jpg")]));
  await act(() => takeNewBottlePhotos([aPhoto("3.jpg"), aPhoto("4.jpg")]));

  expect(result.current.photos).toHaveLength(3);
  expect(result.current.tooMany).toBe(true);
  expect(received).toHaveLength(3);
});

test.each([
  ["landscape", { width: 4000, height: 3000 }, { width: 2000, height: 1500 }],
  ["portrait", { width: 3000, height: 4500 }, { width: 1333, height: 2000 }],
  ["square", { width: 2001, height: 2001 }, { width: 2000, height: 2000 }],
  ["already small", { width: 1200, height: 900 }, { width: 1200, height: 900 }],
])("a %s photo is uploaded as a JPEG of at most 2,000 px on its long side", async (_, taken, scaled) => {
  const { encoded, closed } = fakeBrowserPhotos(taken);
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("k1", received));

  await takeNewBottlePhotos([aPhoto()]);

  expect(encoded).toEqual([{ ...scaled, quality: 0.85, type: "image/jpeg" }]);
  expect(closed).toEqual(["bitmap"]);
  const [upload] = received;
  expect(upload?.type).toBe("image/jpeg");
  expect(upload?.size).toBe(800_000);
});

test("the JPEG quality steps down until the photo is about 1 MB", async () => {
  const { encoded } = fakeBrowserPhotos({ jpegSizes: [1_600_000, 1_200_000, 1_000_000, 700_000] });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("k1", received));

  await takeNewBottlePhotos([aPhoto()]);

  expect(encoded.map((jpeg) => jpeg.quality)).toEqual([0.85, 0.75, 0.65]);
  expect(received.map((upload) => upload.size)).toEqual([1_000_000]);
});

test("at the lowest quality the photo is uploaded as it is, and the API judges its size", async () => {
  const { encoded } = fakeBrowserPhotos({ jpegSizes: [3_000_000] });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("k1", received));

  await takeNewBottlePhotos([aPhoto()]);

  expect(encoded.map((jpeg) => jpeg.quality)).toEqual([0.85, 0.75, 0.65, 0.55, 0.45]);
  expect(received.map((upload) => upload.size)).toEqual([3_000_000]);
});

test("a file the browser cannot read as an image goes up unchanged, and the API's refusal is shown in German", async () => {
  const { encoded } = fakeBrowserPhotos({ readable: false });
  const received: File[] = [];
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format", 400, received));
  const { result } = renderHook(() => useNewBottlePhotos());
  const notAPhoto = new File(["%PDF-1.7"], "label.pdf", { type: "application/pdf" });

  await act(() => takeNewBottlePhotos([notAPhoto]));

  expect(encoded).toEqual([]);
  expect(received.map((upload) => [upload.size, upload.type])).toEqual([[8, "application/pdf"]]);
  expect(result.current.photos).toEqual([
    { status: "refused", preview: "blob:preview-1", problem: "photo.unsupportedFormat" },
  ]);
  expect(storedNewBottlePhotos()).toEqual({ photos: [], mainPhoto: null });
});

test.each([
  ["the API", 400, "photos.too-large"],
  ["Vercel, before the API", 413, "unknown"],
])("a photo too large for %s is refused as too large", async (_, status, code) => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.refusesPhoto(code, status));
  const { result } = renderHook(() => useNewBottlePhotos());

  await act(() => takeNewBottlePhotos([aPhoto()]));

  expect(result.current.photos).toMatchObject([{ status: "refused", problem: "photo.tooLarge" }]);
});

test("when the upload fails for another reason, the Owner is asked to try again", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.refusesPhoto("unknown", 500));
  const { result } = renderHook(() => useNewBottlePhotos());

  await act(() => takeNewBottlePhotos([aPhoto()]));

  expect(result.current.photos).toMatchObject([{ status: "refused", problem: "errors.unexpected" }]);
});

test("an upload that answers after the Owner removed its photo leaves nothing behind", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize] });
  const { handler, answerTheFirst } = racingUploads(storedAs("late"), storedAs("unused"));
  server.use(handler);
  const { result } = renderHook(() => useNewBottlePhotos());
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhotos([aPhoto()]);
  });

  act(() => {
    removeNewBottlePhoto("blob:preview-1");
  });
  answerTheFirst();
  await act(() => taking);

  expect(result.current.photos).toEqual([]);
  expect(storedNewBottlePhotos()).toEqual({ photos: [], mainPhoto: null });
});

test("an upload that answers after the Owner left the form leaves no photo behind", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize] });
  const { handler, answerTheFirst } = racingUploads(storedAs("late"), storedAs("unused"));
  server.use(handler);
  const { result } = renderHook(() => useNewBottlePhotos());
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhotos([aPhoto()]);
  });

  act(forgetNewBottlePhotos);
  answerTheFirst();
  await act(() => taking);

  expect(result.current.photos).toEqual([]);
});

test("a watcher hears the photos as they are now and every change until it stops watching", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef"));
  const heard: NewBottlePhoto[][] = [];
  const stop = watchNewBottlePhotos((photos) => {
    heard.push(photos);
  });

  await takeNewBottlePhotos([aPhoto()]);
  stop();
  forgetNewBottlePhotos();

  expect(heard).toEqual([
    [],
    [{ status: "uploading", preview: "blob:preview-1" }],
    [{ status: "stored", preview: "blob:preview-1", key: "0123456789abcdef0123456789abcdef" }],
  ]);
});

test("removing a photo releases its preview", async () => {
  const { released } = fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("k1"));
  await takeNewBottlePhotos([aPhoto("first.jpg"), aPhoto("second.jpg")]);

  removeNewBottlePhoto("blob:preview-1");

  expect(released).toEqual(["blob:preview-1"]);
});

test("forgetting the photos releases every preview and leaves the next new Bottle without one", async () => {
  const { released } = fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("k1"));
  await takeNewBottlePhotos([aPhoto("first.jpg"), aPhoto("second.jpg")]);

  forgetNewBottlePhotos();

  expect(released).toEqual(["blob:preview-1", "blob:preview-2"]);
  expect(storedNewBottlePhotos()).toEqual({ photos: [], mainPhoto: null });
});
