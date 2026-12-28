import { QueryClient, QueryObserver, focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { offlineCache } from "../offlineCache";
import { answerOneFirstOnReturn } from "../oneRequestFirst";

let visibility: DocumentVisibilityState = "visible";
let asked: string[] = [];
let waiting = new Map<string, (failure?: Error) => void>();
let close: (() => void)[] = [];

function answering(name: string): () => Promise<string> {
  return () => {
    asked.push(name);
    return new Promise((resolve, reject) => {
      waiting.set(name, (failure) => {
        if (failure === undefined) {
          resolve(name);
        } else {
          reject(failure);
        }
      });
    });
  };
}

function answer(name: string, failure?: Error): void {
  waiting.get(name)?.(failure);
}

const me = { queryKey: ["auth", "me"] as const, queryFn: answering("me") };
const cabinets = { queryKey: ["cabinets"] as const, queryFn: answering("cabinets") };
const bottles = { queryKey: ["bottles"] as const, queryFn: answering("bottles") };

async function aVisit(shown: { queryKey: readonly ["cabinets" | "bottles"]; queryFn: () => Promise<string> }[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  offlineCache.keepReadableOffline(queryClient, answerOneFirstOnReturn(queryClient, me));
  queryClient.mount();
  const signedIn = queryClient.query(me);
  answer("me");
  await signedIn;
  const unsubscribed = shown.map((options) =>
    new QueryObserver(queryClient, options).subscribe(() => {
      // Only the subscription matters: it makes the query one the screen shows.
    }),
  );
  for (const { queryKey } of shown) {
    answer(queryKey[0]);
  }
  await vi.advanceTimersByTimeAsync(10);
  close = [
    ...unsubscribed,
    () => {
      queryClient.unmount();
    },
  ];
  asked = [];
  return { queryClient };
}

async function turn(state: DocumentVisibilityState): Promise<void> {
  visibility = state;
  globalThis.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(10);
}

async function leaveAndReturn(): Promise<void> {
  await turn("hidden");
  await turn("visible");
}

beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  asked = [];
  waiting = new Map();
});

afterEach(() => {
  for (const each of close) {
    each();
  }
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

test("on return one request is answered before the others start", async () => {
  await aVisit([cabinets, bottles]);

  await leaveAndReturn();
  expect(asked).toEqual(["me"]);

  answer("me");
  await vi.advanceTimersByTimeAsync(10);
  expect(asked).toEqual(["me", "cabinets", "bottles"]);
});

test("a screen with a single request asks only that", async () => {
  await aVisit([cabinets]);

  await leaveAndReturn();

  expect(asked).toEqual(["cabinets"]);
});

test("the rest follows when the first request fails", async () => {
  await aVisit([cabinets, bottles]);
  await leaveAndReturn();

  answer("me", new Error("No network."));
  await vi.advanceTimersByTimeAsync(10);

  expect(asked).toEqual(["me", "cabinets", "bottles"]);
});

test("the rest follows when the first request is not answered in time", async () => {
  await aVisit([cabinets, bottles]);
  await leaveAndReturn();

  await vi.advanceTimersByTimeAsync(10_000);

  expect(asked).toEqual(["me", "cabinets", "bottles"]);
});

test("after reconnecting one request is answered before the app counts as online", async () => {
  await aVisit([cabinets, bottles]);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  onlineManager.setOnline(false);

  globalThis.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(10);
  expect(asked).toEqual(["me"]);
  expect(onlineManager.isOnline()).toBe(false);

  answer("me");
  await vi.advanceTimersByTimeAsync(10);
  expect(onlineManager.isOnline()).toBe(true);
  expect(asked).toEqual(["me", "cabinets", "bottles"]);
});

test("a connection lost again while asking leaves the app offline", async () => {
  await aVisit([cabinets, bottles]);
  onlineManager.setOnline(false);

  globalThis.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(10);
  globalThis.dispatchEvent(new Event("offline"));
  answer("me");
  await vi.advanceTimersByTimeAsync(10);

  expect(onlineManager.isOnline()).toBe(false);
});

async function reconnect(): Promise<void> {
  onlineManager.setOnline(false);
  globalThis.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(10);
}

test.each([
  ["focus", leaveAndReturn],
  ["reconnect", reconnect],
])("without the preferred query a shown one goes first, and only once (%s)", async (_way, comeBack) => {
  const { queryClient } = await aVisit([cabinets, bottles]);
  queryClient.removeQueries(me);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);

  await comeBack();
  expect(asked).toEqual(["cabinets"]);

  answer("cabinets");
  await vi.advanceTimersByTimeAsync(10);
  expect(asked).toEqual(["cabinets", "bottles"]);
});

test("the next return asks again", async () => {
  await aVisit([cabinets, bottles]);
  await leaveAndReturn();
  for (const name of ["me", "cabinets", "bottles"]) {
    answer(name);
    await vi.advanceTimersByTimeAsync(10);
  }
  asked = [];

  await leaveAndReturn();
  expect(asked).toEqual(["me"]);
});

test("leaving again before the first answer keeps the rest back", async () => {
  await aVisit([cabinets, bottles]);
  await leaveAndReturn();

  await turn("hidden");
  answer("me");
  await vi.advanceTimersByTimeAsync(10);

  expect(asked).toEqual(["me"]);
});

test("an unmounted client stops listening", async () => {
  await aVisit([cabinets, bottles]);
  for (const each of close) {
    each();
  }
  close = [];

  await leaveAndReturn();

  expect(asked).toEqual([]);
});
