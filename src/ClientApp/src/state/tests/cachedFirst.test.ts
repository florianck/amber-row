import { onlineManager } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { cachedFirst } from "../cachedFirst";
import { offlineCache } from "../offlineCache";

const bottles = ["bottles", "list", "zuhause"] as const;

function aClientReadableOffline() {
  const queryClient = createTestQueryClient();
  offlineCache.keepReadableOffline(queryClient);
  return queryClient;
}

function neverAnswered<Answer>(): Promise<Answer> {
  return new Promise<Answer>(() => {});
}

function aServerThatNeverAnswers() {
  return vi.fn<() => Promise<string[]>>(() => neverAnswered());
}

test("data never loaded is fetched", async () => {
  const queryClient = aClientReadableOffline();

  await expect(
    cachedFirst(queryClient, { queryKey: bottles, queryFn: () => Promise.resolve(["Laphroaig"]) }),
  ).resolves.toEqual(["Laphroaig"]);
});

test("loaded data is there at once, without waiting for the server", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const fetchBottles = aServerThatNeverAnswers();

  await expect(cachedFirst(queryClient, { queryKey: bottles, queryFn: fetchBottles })).resolves.toEqual(["Laphroaig"]);
  expect(fetchBottles).toHaveBeenCalledOnce();
});

test("loaded data is refreshed behind it", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);

  await cachedFirst(queryClient, { queryKey: bottles, queryFn: () => Promise.resolve(["Laphroaig", "Metaxa"]) });

  await waitFor(() => {
    expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig", "Metaxa"]);
  });
});

test("data a change made outdated is fetched before it is shown", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  await queryClient.invalidateQueries({ queryKey: bottles });

  await expect(
    cachedFirst(queryClient, { queryKey: bottles, queryFn: () => Promise.resolve(["Laphroaig", "Metaxa"]) }),
  ).resolves.toEqual(["Laphroaig", "Metaxa"]);
});

test("data kept on the device from an earlier visit shows at once and is refreshed", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"], { updatedAt: 0 });

  await expect(
    cachedFirst(queryClient, { queryKey: bottles, queryFn: () => Promise.resolve(["Metaxa"]) }),
  ).resolves.toEqual(["Laphroaig"]);

  await waitFor(() => {
    expect(queryClient.getQueryData(bottles)).toEqual(["Metaxa"]);
  });
});

test("fresh data is read without asking", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const fetchBottles = aServerThatNeverAnswers();

  await expect(
    cachedFirst(queryClient, { queryKey: bottles, queryFn: fetchBottles, staleTime: 60_000 }),
  ).resolves.toEqual(["Laphroaig"]);
  expect(fetchBottles).not.toHaveBeenCalled();
});

test("offline, data kept on the device from an earlier visit is read", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"], { updatedAt: 0 });
  onlineManager.setOnline(false);

  await expect(cachedFirst(queryClient, { queryKey: bottles, queryFn: aServerThatNeverAnswers() })).resolves.toEqual([
    "Laphroaig",
  ]);
});

test("a refresh that fails keeps the loaded data and is not left unhandled", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const fetchBottles = vi.fn<() => Promise<string[]>>(() => Promise.reject(new TypeError("Failed to fetch")));

  await expect(cachedFirst(queryClient, { queryKey: bottles, queryFn: fetchBottles })).resolves.toEqual(["Laphroaig"]);

  await waitFor(() => {
    expect(queryClient.getQueryState(bottles)?.status).toBe("error");
  });
  expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig"]);
});

test("a failure of data never loaded stays a failure", async () => {
  const queryClient = aClientReadableOffline();

  await expect(
    cachedFirst(queryClient, { queryKey: bottles, queryFn: () => Promise.reject(new TypeError("Failed to fetch")) }),
  ).rejects.toThrow("Failed to fetch");
});

test("offline, loaded data is read without asking the server", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  onlineManager.setOnline(false);
  const fetchBottles = aServerThatNeverAnswers();

  await expect(cachedFirst(queryClient, { queryKey: bottles, queryFn: fetchBottles })).resolves.toEqual(["Laphroaig"]);
  expect(fetchBottles).not.toHaveBeenCalled();
});

test("a signed-out answer cached as null counts as loaded", async () => {
  const queryClient = aClientReadableOffline();
  queryClient.setQueryData(["auth", "me"], null);
  const fetchOwner = vi.fn<() => Promise<null>>(() => neverAnswered());

  await expect(cachedFirst(queryClient, { queryKey: ["auth", "me"], queryFn: fetchOwner })).resolves.toBeNull();
});
