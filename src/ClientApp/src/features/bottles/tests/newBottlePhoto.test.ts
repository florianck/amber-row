import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../bottleHandlers";
import {
  forgetNewBottlePhoto,
  type NewBottlePhoto,
  storedNewBottlePhoto,
  takeNewBottlePhoto,
  useNewBottlePhoto,
  watchNewBottlePhoto,
} from "../newBottlePhoto";
import { aPhoto, fakeBrowserPhotos, firstPhotoSize, racingUploads, refusedAs, storedAs } from "./fakePhotos";

test("a taken photo shows at once while it uploads, then the form holds only its key", async () => {
  const { previews } = fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef"));
  const photo = aPhoto();
  const { result } = renderHook(() => useNewBottlePhoto());

  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhoto(photo);
  });

  expect(result.current).toEqual({ status: "uploading", preview: "blob:preview-1" });
  expect(previews).toEqual([photo]);
  expect(storedNewBottlePhoto()).toBeNull();
  await act(() => taking);
  expect(result.current).toEqual({
    status: "stored",
    preview: "blob:preview-1",
    key: "0123456789abcdef0123456789abcdef",
  });
  expect(storedNewBottlePhoto()).toBe("0123456789abcdef0123456789abcdef");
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

  await takeNewBottlePhoto(aPhoto());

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

  await takeNewBottlePhoto(aPhoto());

  expect(encoded.map((jpeg) => jpeg.quality)).toEqual([0.85, 0.75, 0.65]);
  expect(received.map((upload) => upload.size)).toEqual([1_000_000]);
});

test("at the lowest quality the photo is uploaded as it is, and the API judges its size", async () => {
  const { encoded } = fakeBrowserPhotos({ jpegSizes: [3_000_000] });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("k1", received));

  await takeNewBottlePhoto(aPhoto());

  expect(encoded.map((jpeg) => jpeg.quality)).toEqual([0.85, 0.75, 0.65, 0.55, 0.45]);
  expect(received.map((upload) => upload.size)).toEqual([3_000_000]);
});

test("a file the browser cannot read as an image goes up unchanged, and the API's refusal is shown in German", async () => {
  const { encoded } = fakeBrowserPhotos({ readable: false });
  const received: File[] = [];
  server.use(bottleHandlers.refusesPhoto("photos.unsupported-format", 400, received));
  const { result } = renderHook(() => useNewBottlePhoto());
  const notAPhoto = new File(["%PDF-1.7"], "label.pdf", { type: "application/pdf" });

  await act(() => takeNewBottlePhoto(notAPhoto));

  expect(encoded).toEqual([]);
  expect(received.map((upload) => [upload.size, upload.type])).toEqual([[8, "application/pdf"]]);
  expect(result.current).toEqual({ status: "refused", preview: "blob:preview-1", problem: "photo.unsupportedFormat" });
  expect(storedNewBottlePhoto()).toBeNull();
});

test.each([
  ["the API", 400, "photos.too-large"],
  ["Vercel, before the API", 413, "unknown"],
])("a photo too large for %s is refused as too large", async (_, status, code) => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.refusesPhoto(code, status));
  const { result } = renderHook(() => useNewBottlePhoto());

  await act(() => takeNewBottlePhoto(aPhoto()));

  expect(result.current).toMatchObject({ status: "refused", problem: "photo.tooLarge" });
});

test("when the upload fails for another reason, the Owner is asked to try again", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.refusesPhoto("unknown", 500));
  const { result } = renderHook(() => useNewBottlePhoto());

  await act(() => takeNewBottlePhoto(aPhoto()));

  expect(result.current).toMatchObject({ status: "refused", problem: "errors.unexpected" });
});

test("a photo taken while another uploads replaces it, and the earlier upload's answer is ignored", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize, 700_000] });
  const { handler, answerTheFirst } = racingUploads(storedAs("first"), storedAs("second"));
  server.use(handler);
  const { result } = renderHook(() => useNewBottlePhoto());

  let first = Promise.resolve();
  act(() => {
    first = takeNewBottlePhoto(aPhoto("first.jpg"));
  });
  await act(() => takeNewBottlePhoto(aPhoto("second.jpg")));
  answerTheFirst();
  await act(() => first);

  expect(result.current).toEqual({ status: "stored", preview: "blob:preview-2", key: "second" });
});

test("a refusal of an earlier photo does not replace a later one", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize, 700_000] });
  const { handler, answerTheFirst } = racingUploads(refusedAs("photos.unsupported-format"), storedAs("second"));
  server.use(handler);
  const { result } = renderHook(() => useNewBottlePhoto());

  let first = Promise.resolve();
  act(() => {
    first = takeNewBottlePhoto(aPhoto("first.jpg"));
  });
  await act(() => takeNewBottlePhoto(aPhoto("second.jpg")));
  answerTheFirst();
  await act(() => first);

  expect(result.current).toEqual({ status: "stored", preview: "blob:preview-2", key: "second" });
});

test("forgetting the photo leaves the next new Bottle without one", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("k1"));
  const { result } = renderHook(() => useNewBottlePhoto());
  await act(() => takeNewBottlePhoto(aPhoto()));

  act(() => {
    forgetNewBottlePhoto();
  });

  await waitFor(() => {
    expect(result.current).toEqual({ status: "none" });
  });
  expect(storedNewBottlePhoto()).toBeNull();
});

test("an upload that answers after the Owner left the form leaves no photo behind", async () => {
  fakeBrowserPhotos({ jpegSizes: [firstPhotoSize] });
  const { handler, answerTheFirst } = racingUploads(storedAs("late"), storedAs("unused"));
  server.use(handler);
  const { result } = renderHook(() => useNewBottlePhoto());
  let taking = Promise.resolve();
  act(() => {
    taking = takeNewBottlePhoto(aPhoto());
  });

  act(() => {
    forgetNewBottlePhoto();
  });
  answerTheFirst();
  await act(() => taking);

  expect(result.current).toEqual({ status: "none" });
  expect(storedNewBottlePhoto()).toBeNull();
});

test("a watcher hears the photo as it is now and every change until it stops watching", async () => {
  fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef"));
  const heard: NewBottlePhoto[] = [];
  const stop = watchNewBottlePhoto((photo) => {
    heard.push(photo);
  });

  await takeNewBottlePhoto(aPhoto());
  stop();
  forgetNewBottlePhoto();

  expect(heard).toEqual([
    { status: "none" },
    { status: "uploading", preview: "blob:preview-1" },
    { status: "stored", preview: "blob:preview-1", key: "0123456789abcdef0123456789abcdef" },
  ]);
});

test("a new photo releases the preview of the photo it replaces", async () => {
  const { released } = fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("k1"));
  await takeNewBottlePhoto(aPhoto("first.jpg"));

  await takeNewBottlePhoto(aPhoto("second.jpg"));

  expect(released).toEqual(["blob:preview-1"]);
});

test("forgetting the photo releases its preview", async () => {
  const { released } = fakeBrowserPhotos();
  server.use(bottleHandlers.storesPhoto("k1"));
  await takeNewBottlePhoto(aPhoto());

  forgetNewBottlePhoto();

  expect(released).toEqual(["blob:preview-1"]);
});
