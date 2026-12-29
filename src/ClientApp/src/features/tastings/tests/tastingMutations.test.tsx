import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { afterEach, expect, test } from "vitest";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderMutation } from "../../../testing/renderMutation";
import { server } from "../../../testing/server";
import { aTasting, tastingHandlers } from "../tastingHandlers";
import { tastingMutations } from "../tastingMutations";
import { tastingQueries } from "../tastingQueries";

const detail = tastingQueries.detail("t1").queryKey;
const list = tastingQueries.list("c1").queryKey;
const otherList = tastingQueries.list("c2").queryKey;
const allowance = tastingQueries.allowance().queryKey;

afterEach(() => {
  localStorage.clear();
});

function aCache(): QueryClient {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(list, []);
  queryClient.setQueryData(otherList, []);
  queryClient.setQueryData(allowance, { remaining: 8, total: 10, month: "2026-12" });
  return queryClient;
}

function isOutdated(queryClient: QueryClient, queryKey: QueryKey): boolean {
  return queryClient.getQueryState(queryKey)?.isInvalidated === true;
}

test("a suggested Tasting is cached and marks its Cabinet's list and the Allowance", async () => {
  const suggested = aTasting();
  const received: unknown[] = [];
  server.use(tastingHandlers.suggests(suggested, received));
  const queryClient = aCache();
  const { result } = renderMutation(queryClient, tastingMutations.suggest(queryClient));
  const wanted = { bottleCount: 3, tasters: 4, wish: "Ohne Rauch" };

  await expect(result.current.mutateAsync({ cabinetId: "c1", wanted })).resolves.toEqual(suggested);

  expect(received).toEqual([wanted]);
  expect(queryClient.getQueryData(detail)).toEqual(suggested);
  expect(isOutdated(queryClient, list)).toBe(true);
  expect(isOutdated(queryClient, otherList)).toBe(false);
  expect(isOutdated(queryClient, allowance)).toBe(true);
});

test.each([
  ["ends in a network error", tastingHandlers.losesTheSuggestion("c1")],
  ["is refused", tastingHandlers.refusesSuggesting("c1", "tastings.allowance-used-up")],
])("a suggestion that %s marks the list, which may hold it anyway, and the Allowance", async (_, handler) => {
  server.use(handler);
  const queryClient = aCache();
  const { result } = renderMutation(queryClient, tastingMutations.suggest(queryClient));

  await expect(
    result.current.mutateAsync({ cabinetId: "c1", wanted: { bottleCount: 3, tasters: 4 } }),
  ).rejects.toBeInstanceOf(Error);

  expect(isOutdated(queryClient, list)).toBe(true);
  expect(isOutdated(queryClient, otherList)).toBe(false);
  expect(isOutdated(queryClient, allowance)).toBe(true);
});

test("a running suggestion is found by its mutation key, so it can be waited for from anywhere", () => {
  const queryClient = createTestQueryClient();

  expect(tastingMutations.suggest(queryClient).mutationKey).toEqual(["tastings", "suggest"]);
});

test("a Tasting lined up by hand is cached and marks only its Cabinet's list", async () => {
  const linedUp = aTasting({ thread: null });
  const received: unknown[] = [];
  server.use(tastingHandlers.linesUp(linedUp, received));
  const queryClient = aCache();
  const { result } = renderMutation(queryClient, tastingMutations.lineUp(queryClient));
  const tasting = { title: "Freitag", tasters: 2, bottleIds: ["b1", "b2"] };

  await expect(result.current.mutateAsync({ cabinetId: "c1", tasting })).resolves.toEqual(linedUp);

  expect(received).toEqual([tasting]);
  expect(queryClient.getQueryData(detail)).toEqual(linedUp);
  expect(isOutdated(queryClient, list)).toBe(true);
  expect(isOutdated(queryClient, otherList)).toBe(false);
  expect(isOutdated(queryClient, allowance)).toBe(false);
});

test("a changed Line-up is cached and marks the list, keeping the step on the device", async () => {
  const changed = aTasting({ thread: null });
  const received: unknown[] = [];
  server.use(tastingHandlers.setsLineUp(changed, received));
  const queryClient = aCache();
  queryClient.setQueryData(detail, aTasting());
  rememberShownDram("t1", 2);
  const { result } = renderMutation(queryClient, tastingMutations.setLineUp(queryClient));
  const drams = [{ dramId: "d2" }, { bottleId: "b3" }];

  await result.current.mutateAsync({ tastingId: "t1", drams });

  expect(received).toEqual([{ drams }]);
  expect(queryClient.getQueryData(detail)).toEqual(changed);
  expect(isOutdated(queryClient, list)).toBe(true);
  expect(lastShownDram("t1")).toBe(2);
});

test("completing a Tasting caches it, marks the list and forgets the step", async () => {
  const completed = aTasting({ completedAt: "2026-12-01T21:00:00Z", favouriteDramId: "d2" });
  const received: unknown[] = [];
  server.use(tastingHandlers.completes(completed, received));
  const queryClient = aCache();
  rememberShownDram("t1", 2);
  const { result } = renderMutation(queryClient, tastingMutations.complete(queryClient));

  await result.current.mutateAsync({ tastingId: "t1", favouriteDramId: "d2" });

  expect(received).toEqual([{ favouriteDramId: "d2" }]);
  expect(queryClient.getQueryData(detail)).toEqual(completed);
  expect(isOutdated(queryClient, list)).toBe(true);
  expect(lastShownDram("t1")).toBeUndefined();
});

test.each([
  [
    "Line-up change",
    tastingHandlers.refusesLineUp("t1", "tastings.dram-gone"),
    (queryClient: QueryClient) =>
      renderMutation(queryClient, tastingMutations.setLineUp(queryClient)).result.current.mutateAsync({
        tastingId: "t1",
        drams: [],
      }),
  ],
  [
    "completion",
    tastingHandlers.refusesCompletion("t1", "tastings.already-completed"),
    (queryClient: QueryClient) =>
      renderMutation(queryClient, tastingMutations.complete(queryClient)).result.current.mutateAsync({
        tastingId: "t1",
        favouriteDramId: null,
      }),
  ],
])("a refused %s marks the Tasting, which someone else may have changed", async (_, handler, change) => {
  server.use(handler);
  const queryClient = aCache();
  queryClient.setQueryData(detail, aTasting());
  rememberShownDram("t1", 2);

  await expect(change(queryClient)).rejects.toBeInstanceOf(Error);

  expect(isOutdated(queryClient, detail)).toBe(true);
  expect(lastShownDram("t1")).toBe(2);
});

test("deleting a Tasting drops it, marks its Cabinet's list and forgets the step", async () => {
  const deleted: string[] = [];
  server.use(tastingHandlers.deletes("t1", deleted));
  const queryClient = aCache();
  queryClient.setQueryData(detail, aTasting());
  rememberShownDram("t1", 2);
  const { result } = renderMutation(queryClient, tastingMutations.delete(queryClient));

  await result.current.mutateAsync({ tastingId: "t1", cabinetId: "c1" });

  expect(deleted).toEqual(["t1"]);
  expect(queryClient.getQueryState(detail)).toBeUndefined();
  expect(isOutdated(queryClient, list)).toBe(true);
  expect(isOutdated(queryClient, otherList)).toBe(false);
  expect(lastShownDram("t1")).toBeUndefined();
});

test("a refused deletion keeps the Tasting and the step", async () => {
  server.use(tastingHandlers.refusesDeletion("t1"));
  const queryClient = aCache();
  queryClient.setQueryData(detail, aTasting());
  rememberShownDram("t1", 2);
  const { result } = renderMutation(queryClient, tastingMutations.delete(queryClient));

  await expect(result.current.mutateAsync({ tastingId: "t1", cabinetId: "c1" })).rejects.toBeInstanceOf(Error);

  expect(queryClient.getQueryData(detail)).toBeDefined();
  expect(lastShownDram("t1")).toBe(2);
});
