import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import {
  fillWithAutofill,
  followNewBottlePhoto,
  forgetAutofill,
  readStoredPhotos,
  retryAutofill,
  useAutofill,
  useAutofillReading,
} from "../autofill";
import { aSuggestion, anAllowance, autofillHandlers } from "../autofillHandlers";
import { autofillQueries } from "../autofillQueries";
import { aPhotoWatch } from "./photoWatch";

const key = "0123456789abcdef0123456789abcdef";
const backKey = "00112233445566778899aabbccddeeff";

afterEach(forgetAutofill);

function follow(photos = aPhotoWatch()) {
  const queryClient = createTestQueryClient();
  const filled: SuggestedFields[] = [];
  followNewBottlePhoto({ watch: photos.watch, queryClient });
  fillWithAutofill((fields) => {
    filled.push(fields);
  });
  const { result } = renderHook(() => useAutofill());
  return { photos, queryClient, filled, flow: result };
}

test("a stored photo is read, and its suggestion fills the form and updates the Allowance", async () => {
  const suggestion = aSuggestion();
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(suggestion, received));
  const { photos, queryClient, filled, flow } = follow();

  act(() => {
    photos.show({ status: "uploading" });
  });
  expect(flow.current).toEqual({ status: "uploading" });
  act(() => {
    photos.show({ status: "stored", key });
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key] });
  await waitFor(() => {
    expect(flow.current).toEqual({ status: "suggested", photos: [key], fields: suggestion.fields });
  });
  expect(received).toEqual([{ photos: [key] }]);
  expect(filled).toEqual([suggestion.fields]);
  expect(queryClient.getQueryData(autofillQueries.allowance().queryKey)).toEqual(anAllowance({ remaining: 26 }));
});

test("a photo already stored when the form opens is read at once", async () => {
  server.use(autofillHandlers.suggests());
  const { flow } = follow(aPhotoWatch({ status: "stored", key }));

  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
});

test("a form that opens after the answer is filled when it opens", async () => {
  const suggestion = aSuggestion();
  server.use(autofillHandlers.suggests(suggestion));
  const { flow } = follow(aPhotoWatch({ status: "stored", key }));
  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
  const filled: SuggestedFields[] = [];

  fillWithAutofill((fields) => {
    filled.push(fields);
  });

  expect(filled).toEqual([suggestion.fields]);
});

test("an answer that recognised no spirit fills nothing", async () => {
  server.use(autofillHandlers.suggests(aSuggestion({ recognised: false })));
  const { filled, flow } = follow(aPhotoWatch({ status: "stored", key }));

  await waitFor(() => {
    expect(flow.current).toEqual({ status: "notRecognised", photos: [key] });
  });
  expect(filled).toEqual([]);
});

test("a failed reading gives its reservation back and can be tried again with the same photo", async () => {
  server.use(autofillHandlers.refuses("autofill.reading-failed", 503));
  const { flow, filled, queryClient } = follow(aPhotoWatch({ status: "stored", key }));
  queryClient.setQueryData(autofillQueries.allowance().queryKey, anAllowance({ remaining: 26 }));
  const observed = queryClient.getQueryCache().find({ queryKey: autofillQueries.allowance().queryKey });
  await waitFor(() => {
    expect(flow.current).toEqual({ status: "failed", photos: [key] });
  });
  await waitFor(() => {
    expect(observed?.state.isInvalidated).toBe(true);
  });
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));

  act(retryAutofill);

  expect(flow.current).toEqual({ status: "reading", photos: [key] });
  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
  expect(received).toEqual([{ photos: [key] }]);
  expect(filled).toHaveLength(1);
});

test("an Allowance used up refuses and the panel's Allowance is read again", async () => {
  server.use(
    autofillHandlers.refuses("autofill.allowance-used-up", 409),
    autofillHandlers.allowance(anAllowance({ remaining: 0 })),
  );
  const { queryClient, flow } = follow(aPhotoWatch({ status: "stored", key }));
  queryClient.setQueryData(autofillQueries.allowance().queryKey, anAllowance({ remaining: 1 }));
  const observed = queryClient.getQueryCache().find({ queryKey: autofillQueries.allowance().queryKey });

  await waitFor(() => {
    expect(flow.current).toEqual({ status: "allowanceUsedUp", photos: [key] });
  });
  await waitFor(() => {
    expect(observed?.state.isInvalidated).toBe(true);
  });
});

test("a Budget used up refuses with its own state", async () => {
  server.use(autofillHandlers.refuses("autofill.budget-used-up", 409), autofillHandlers.allowance());
  const { flow } = follow(aPhotoWatch({ status: "stored", key }));

  await waitFor(() => {
    expect(flow.current).toEqual({ status: "budgetUsedUp", photos: [key] });
  });
});

test("there is nothing to retry unless a reading failed", () => {
  const { flow } = follow();

  act(retryAutofill);

  expect(flow.current).toEqual({ status: "idle" });
});

test("a refused or removed photo leaves nothing to read", () => {
  const { photos, flow } = follow();
  act(() => {
    photos.show({ status: "uploading" });
  });

  act(() => {
    photos.show({ status: "refused" });
  });

  expect(flow.current).toEqual({ status: "idle" });
});

test("leaving the form stops following the photo and forgets the flow", async () => {
  server.use(autofillHandlers.suggests());
  const { photos, flow } = follow(aPhotoWatch({ status: "stored", key }));
  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });

  act(forgetAutofill);

  expect(photos.watched()).toBe(false);
  expect(flow.current).toEqual({ status: "idle" });
});

function readOnRequest() {
  const queryClient = createTestQueryClient();
  const filled: SuggestedFields[] = [];
  fillWithAutofill((fields) => {
    filled.push(fields);
  });
  const { result } = renderHook(() => useAutofill());
  return { queryClient, filled, flow: result };
}

test("a saved Bottle's stored photos are read on request in one Autofill, without an upload", async () => {
  const suggestion = aSuggestion();
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(suggestion, received));
  const { queryClient, filled, flow } = readOnRequest();

  act(() => {
    readStoredPhotos([key, backKey], queryClient);
  });

  expect(flow.current).toEqual({ status: "reading", photos: [key, backKey] });
  await waitFor(() => {
    expect(flow.current).toEqual({ status: "suggested", photos: [key, backKey], fields: suggestion.fields });
  });
  expect(received).toEqual([{ photos: [key, backKey] }]);
  expect(filled).toEqual([suggestion.fields]);
  expect(queryClient.getQueryData(autofillQueries.allowance().queryKey)).toEqual(anAllowance({ remaining: 26 }));
});

test("a failed reading of a stored photo can be tried again", async () => {
  server.use(autofillHandlers.refuses("autofill.reading-failed", 503));
  const { queryClient, filled, flow } = readOnRequest();
  act(() => {
    readStoredPhotos([key], queryClient);
  });
  await waitFor(() => {
    expect(flow.current).toEqual({ status: "failed", photos: [key] });
  });
  server.use(autofillHandlers.suggests());

  act(retryAutofill);

  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
  expect(filled).toHaveLength(1);
});

test("a stored photo is not read twice at the same time", async () => {
  const received: unknown[] = [];
  server.use(autofillHandlers.suggests(aSuggestion(), received));
  const { queryClient, flow } = readOnRequest();

  act(() => {
    readStoredPhotos([key], queryClient);
    readStoredPhotos([key], queryClient);
  });

  await waitFor(() => {
    expect(flow.current.status).toBe("suggested");
  });
  expect(received).toHaveLength(1);
});

test("Autofill counts as reading from the upload of the photo until Claude answers", async () => {
  server.use(autofillHandlers.suggests());
  const { photos } = follow();
  const { result: reading } = renderHook(() => useAutofillReading());
  expect(reading.current).toBe(false);

  act(() => {
    photos.show({ status: "uploading" });
  });
  expect(reading.current).toBe(true);
  act(() => {
    photos.show({ status: "stored", key });
  });
  expect(reading.current).toBe(true);

  await waitFor(() => {
    expect(reading.current).toBe(false);
  });
});
