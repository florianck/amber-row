import { QueryObserver, focusManager, onlineManager } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { renderMutation } from "../../testing/renderMutation";
import { server } from "../../testing/server";
import { offlineCache } from "../offlineCache";

const bottles = ["bottles", "list", "zuhause"] as const;

function aClientReadableOffline() {
  const queryClient = createTestQueryClient();
  offlineCache.keepReadableOffline(queryClient);
  return queryClient;
}

function goOffline() {
  onlineManager.setOnline(false);
}

test("offline, loaded data is read without asking the server again", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  goOffline();
  const fetchBottles = vi.fn<() => Promise<string[]>>(() => Promise.resolve(["fresh"]));

  await expect(queryClient.query({ queryKey: bottles, queryFn: fetchBottles })).resolves.toEqual(["Laphroaig"]);
  expect(fetchBottles).not.toHaveBeenCalled();
});

test("online, loaded data is fetched again", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);

  await expect(queryClient.query({ queryKey: bottles, queryFn: () => Promise.resolve(["fresh"]) })).resolves.toEqual([
    "fresh",
  ]);
});

test("offline, data that was never loaded fails at once instead of waiting for the connection", async () => {
  const queryClient = aClientReadableOffline();
  goOffline();

  await expect(
    queryClient.query({
      queryKey: ["cabinets", "detail", "büro"],
      queryFn: () => Promise.reject(new TypeError("offline")),
    }),
  ).rejects.toThrow("offline");
});

test("offline, a mutation is never queued for later", async () => {
  const received = vi.fn<() => void>();
  server.use(
    http.post("*/api/cabinets", () => {
      received();
      return HttpResponse.error();
    }),
  );
  const queryClient = aClientReadableOffline();
  goOffline();
  const { result } = renderMutation(queryClient, {
    mutationFn: () => fetch(`${globalThis.location.origin}/api/cabinets`, { method: "POST" }),
  });

  await expect(result.current.mutateAsync()).rejects.toThrow(/fetch/u);
  onlineManager.setOnline(true);

  await waitFor(() => {
    expect(result.current.isError).toBe(true);
  });
  expect(received).toHaveBeenCalledOnce();
  expect(
    queryClient
      .getMutationCache()
      .getAll()
      .filter((mutation) => mutation.state.isPaused),
  ).toHaveLength(0);
});

test("the connection is taken from the browser, also when the app starts offline", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

  aClientReadableOffline();
  expect(onlineManager.isOnline()).toBe(false);

  globalThis.dispatchEvent(new Event("online"));
  await waitFor(() => {
    expect(onlineManager.isOnline()).toBe(true);
  });
  globalThis.dispatchEvent(new Event("offline"));
  expect(onlineManager.isOnline()).toBe(false);
});

test("after a reconnect the mounted data is refreshed, on a return to the app only if the query says so", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.mount();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const fetchBottles = vi.fn<() => Promise<string[]>>(() => Promise.resolve(["fresh"]));
  const leave = new QueryObserver(queryClient, {
    queryKey: bottles,
    queryFn: fetchBottles,
    staleTime: Infinity,
  }).subscribe(() => {});
  const stale = vi.fn<() => Promise<string[]>>(() => Promise.resolve(["fresh"]));
  const leaveStale = new QueryObserver(queryClient, {
    queryKey: ["bottles", "list", "büro"],
    queryFn: stale,
  }).subscribe(() => {});
  await waitFor(() => {
    expect(stale).toHaveBeenCalledOnce();
  });

  focusManager.setFocused(false);
  focusManager.setFocused(true);
  expect(stale).toHaveBeenCalledOnce();

  goOffline();
  onlineManager.setOnline(true);
  await waitFor(() => {
    expect(stale).toHaveBeenCalledTimes(2);
  });
  expect(fetchBottles).not.toHaveBeenCalled();

  focusManager.setFocused(undefined);
  leave();
  leaveStale();
  queryClient.unmount();
});
