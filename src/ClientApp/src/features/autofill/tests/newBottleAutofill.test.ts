import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { followNewBottlePhotos, forgetAutofill, useAutofill } from "../autofill";
import { aSuggestion, autofillHandlers } from "../autofillHandlers";
import { aPhotoWatch, refused, stored, uploading } from "./photoWatch";

const key = "0123456789abcdef0123456789abcdef";
const backKey = "00112233445566778899aabbccddeeff";

afterEach(forgetAutofill);

function follow(photos = aPhotoWatch()) {
  followNewBottlePhotos({ watch: photos.watch, queryClient: createTestQueryClient() });
  const { result } = renderHook(() => useAutofill());
  return { photos, flow: result };
}

test("all photos the Owner brought are read together in one Autofill once every one has settled", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));
  const { photos, flow } = follow(aPhotoWatch([uploading("front"), uploading("back"), uploading("label.pdf")]));

  act(() => {
    photos.show(stored("front", key), uploading("back"), uploading("label.pdf"));
  });
  expect(flow.current).toEqual({ status: "uploading" });
  act(() => {
    photos.show(stored("front", key), stored("back", backKey), refused("label.pdf"));
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key, backKey] });
  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
  expect(received).toEqual([{ photos: [key, backKey] }]);
});

test("a photo added on the form after Autofill started does not start it again", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));
  const { photos, flow } = follow(aPhotoWatch([stored("front", key)]));
  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });

  act(() => {
    photos.show(stored("front", key), uploading("back"));
  });
  act(() => {
    photos.show(stored("front", key), stored("back", backKey));
  });

  expect(flow.current.status).toBe("suggested");
  expect(received).toHaveLength(1);
});

test("a photo added on the form while the brought ones upload is not read with them", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));
  const { photos, flow } = follow(aPhotoWatch([uploading("front")]));

  act(() => {
    photos.show(uploading("front"), stored("back", backKey));
  });
  expect(flow.current).toEqual({ status: "uploading" });
  act(() => {
    photos.show(stored("front", key), stored("back", backKey));
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key] });
  await waitFor(() => {
    expect(received).toEqual([{ photos: [key] }]);
  });
});

test("opened without a photo, the first photos added on the form start Autofill once", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));
  const { photos, flow } = follow();

  act(() => {
    photos.show(uploading("front"), uploading("back"));
  });
  act(() => {
    photos.show(stored("front", key), stored("back", backKey));
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key, backKey] });
  await waitFor(() => {
    expect(received).toEqual([{ photos: [key, backKey] }]);
  });
});

test("when every brought photo is refused, the next photos the Owner adds start Autofill", () => {
  server.use(autofillHandlers.suggests());
  const { photos, flow } = follow(aPhotoWatch([uploading("label.pdf")]));
  act(() => {
    photos.show(refused("label.pdf"));
  });
  expect(flow.current).toEqual({ status: "idle" });

  act(() => {
    photos.show(refused("label.pdf"), stored("front", key));
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key] });
});

test("removing every brought photo while it uploads leaves nothing to read", () => {
  const { photos, flow } = follow(aPhotoWatch([uploading("front")]));

  act(() => {
    photos.show();
  });

  expect(flow.current).toEqual({ status: "idle" });
});
