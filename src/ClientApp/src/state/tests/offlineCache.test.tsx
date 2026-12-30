import { type QueryClient, useIsRestoring } from "@tanstack/react-query";
import { PersistQueryClientProvider, persistQueryClientSave } from "@tanstack/react-query-persist-client";
import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { forgetOfflineDataAfterEach } from "../../testing/forgetOfflineDataAfterEach";
import { offlineCache } from "../offlineCache";

const sevenDays = 7 * 24 * 60 * 60 * 1000;
const cabinets = ["cabinets", "list"] as const;
const bottles = ["bottles", "list", "zuhause"] as const;
const me = ["auth", "me"] as const;
type Key = readonly ["cabinets" | "bottles" | "auth" | "menus" | "tastings", ...string[]];

forgetOfflineDataAfterEach();
afterEach(() => {
  vi.useRealTimers();
});

function Restored() {
  return useIsRestoring() ? null : <p>restored</p>;
}

async function persisting(queryClient: QueryClient) {
  offlineCache.keepReadableOffline(queryClient);
  const rendered = render(
    <PersistQueryClientProvider client={queryClient} persistOptions={offlineCache.persistOptions}>
      <Restored />
    </PersistQueryClientProvider>,
  );
  await screen.findByText("restored");
  await act(() => Promise.resolve());
  expect(queryClient.getQueryCache().hasListeners()).toBe(true);
  return rendered;
}

async function storedKeys(): Promise<string[]> {
  const stored = await offlineCache.persistOptions.persister.restoreClient();
  return stored?.clientState.queries.map((query) => query.queryHash) ?? [];
}

async function untilStored(key: Key) {
  await offlineCache.written();
  expect(await storedKeys()).toContain(JSON.stringify(key));
}

async function afterAReload(): Promise<QueryClient> {
  const reopened = createTestQueryClient();
  const { unmount } = await persisting(reopened);
  unmount();
  return reopened;
}

async function aDeviceThatLoaded(...keys: Key[]): Promise<void> {
  const queryClient = createTestQueryClient();
  const { unmount } = await persisting(queryClient);
  for (const key of keys) {
    queryClient.setQueryData(key, [`loaded ${key.join("/")}`]);
  }
  await untilStored(keys.at(-1) ?? cabinets);
  unmount();
}

test("a reload brings back the Cabinets and Bottles the Owner loaded", async () => {
  await aDeviceThatLoaded(cabinets, bottles);

  const reopened = await afterAReload();

  expect(reopened.getQueryData(cabinets)).toEqual(["loaded cabinets/list"]);
  expect(reopened.getQueryData(bottles)).toEqual(["loaded bottles/list/zuhause"]);
});

test("a reload brings back a Tasting the Owner opened, to be read at the table", async () => {
  const tasting = ["tastings", "detail", "t1"] as const;
  await aDeviceThatLoaded(cabinets, tasting);

  const reopened = await afterAReload();

  expect(reopened.getQueryData(tasting)).toEqual(["loaded tastings/detail/t1"]);
});

test("nothing but Cabinets, Bottles and Tastings is written to the device, so neither auth nor the Guest Menu", async () => {
  await aDeviceThatLoaded(cabinets, me, ["auth", "invitations"], ["menus", "detail", "zuhause"], bottles);

  expect(await storedKeys()).toEqual([JSON.stringify(cabinets), JSON.stringify(bottles)]);
});

test("a failed load is not written to the device", async () => {
  const queryClient = createTestQueryClient();
  await persisting(queryClient);
  await queryClient
    .query({
      queryKey: ["bottles", "detail", "missing"],
      queryFn: () => Promise.reject(new Error("not found")),
    })
    .catch(() => null);
  queryClient.setQueryData(cabinets, ["Zuhause"]);

  await untilStored(cabinets);
  expect(await storedKeys()).toEqual([JSON.stringify(cabinets)]);
});

test("no mutation is written to the device, so none is replayed after a reload", async () => {
  const queryClient = createTestQueryClient();
  const { unmount } = await persisting(queryClient);
  queryClient.getMutationCache().build(queryClient, { mutationKey: ["bottles", "add"] });
  queryClient.setQueryData(cabinets, ["Zuhause"]);
  await untilStored(cabinets);
  unmount();

  const reopened = await afterAReload();

  expect(reopened.getMutationCache().getAll()).toHaveLength(0);
  expect(reopened.getQueryData(cabinets)).toEqual(["Zuhause"]);
});

test("data loaded almost seven days ago is still there", async () => {
  await aDeviceThatLoaded(cabinets);
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + sevenDays - 60_000, shouldAdvanceTime: true });

  const reopened = await afterAReload();

  expect(reopened.getQueryData(cabinets)).toEqual(["loaded cabinets/list"]);
});

test("data older than seven days is gone", async () => {
  await aDeviceThatLoaded(cabinets);
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + sevenDays + 60_000, shouldAdvanceTime: true });

  const reopened = await afterAReload();

  expect(reopened.getQueryData(cabinets)).toBeUndefined();
});

test("data written by another build version is gone", async () => {
  const olderBuild = createTestQueryClient();
  olderBuild.setQueryData(cabinets, ["from the older build"]);
  await persistQueryClientSave({
    queryClient: olderBuild,
    persister: offlineCache.persistOptions.persister,
    buster: "an older build",
  });
  await untilStored(cabinets);

  const reopened = await afterAReload();

  expect(reopened.getQueryData(cabinets)).toBeUndefined();
});

test("forgetting removes the written data from the device", async () => {
  await aDeviceThatLoaded(cabinets, bottles);

  await offlineCache.forget();

  expect(await storedKeys()).toEqual([]);
  const reopened = await afterAReload();
  expect(reopened.getQueryData(cabinets)).toBeUndefined();
});

test("Cabinets and Bottles stay in memory without a page showing them, so they can be written", () => {
  vi.useFakeTimers();
  const queryClient = createTestQueryClient();
  offlineCache.keepReadableOffline(queryClient);
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  queryClient.setQueryData(me, { username: "florian" });

  vi.advanceTimersByTime(sevenDays - 60_000);

  expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig"]);
  expect(queryClient.getQueryData(me)).toBeUndefined();
});

test("the data is dated by the newest load of Cabinets or Bottles", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-28T18:00:00Z") });
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(cabinets, ["Zuhause"]);
  vi.setSystemTime(new Date("2026-11-29T21:30:00Z"));
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  vi.setSystemTime(new Date("2026-11-30T08:00:00Z"));
  queryClient.setQueryData(me, { username: "florian" });

  expect(offlineCache.loadedAt(queryClient)).toEqual(new Date("2026-11-29T21:30:00Z"));
});

test("there is no date when nothing readable offline was loaded", () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(me, { username: "florian" });

  expect(offlineCache.loadedAt(queryClient)).toBeUndefined();
});
