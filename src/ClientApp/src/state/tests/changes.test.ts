import { expect, test } from "vitest";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { deferred } from "../../testing/deferred";
import { answered, outdated } from "../changes";

const bottles = ["bottles", "list", "zuhause"] as const;

function aRefreshStillRunning() {
  const { promise: response, resolve: resolveWith } = deferred<string[]>();
  return {
    queryFn: () => response,
    answer: () => {
      resolveWith(["Laphroaig"]);
    },
  };
}

test("an answer from before the change does not replace it", async () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const refresh = aRefreshStillRunning();
  const running = queryClient.query({ queryKey: bottles, queryFn: refresh.queryFn });

  await answered(queryClient, bottles, ["Laphroaig", "Metaxa"]);
  refresh.answer();
  await running;

  expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig", "Metaxa"]);
});

test("a refresh from before the change leaves the data marked", async () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const refresh = aRefreshStillRunning();
  const running = queryClient.query({ queryKey: bottles, queryFn: refresh.queryFn });

  await outdated(queryClient, { queryKey: bottles });
  refresh.answer();
  await running;

  expect(queryClient.getQueryState(bottles)?.isInvalidated).toBe(true);
});

test("a first load still running is not cancelled", async () => {
  const queryClient = createTestQueryClient();
  const load = aRefreshStillRunning();
  const running = queryClient.query({ queryKey: bottles, queryFn: load.queryFn });

  await outdated(queryClient, { queryKey: bottles });
  load.answer();

  await expect(running).resolves.toEqual(["Laphroaig"]);
});

test("a running refresh of a query the change did not touch goes on", async () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottles, ["Laphroaig"]);
  const refresh = aRefreshStillRunning();
  const running = queryClient.query({ queryKey: bottles, queryFn: refresh.queryFn });

  await outdated(queryClient, { queryKey: ["bottles", "list", "büro"] });

  expect(queryClient.getQueryState(bottles)?.fetchStatus).toBe("fetching");
  refresh.answer();
  await running;
});

test("an answer leaves the running refreshes of other queries alone", async () => {
  const queryClient = createTestQueryClient();
  const members = ["bottles", "list", "zuhause", "members"] as const;
  queryClient.setQueryData(members, ["florian"]);
  const refresh = aRefreshStillRunning();
  const running = queryClient.query({ queryKey: members, queryFn: refresh.queryFn });

  await answered(queryClient, bottles, ["Metaxa"]);

  expect(queryClient.getQueryState(members)?.fetchStatus).toBe("fetching");
  refresh.answer();
  await running;
});
