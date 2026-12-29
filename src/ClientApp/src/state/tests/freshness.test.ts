import { onlineManager } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../testing/createTestQueryClient";
import { deferred } from "../../testing/deferred";
import { askAgain, freshFor } from "../freshness";

const bottles = ["bottles", "list", "zuhause"] as const;
const aMinute = 60_000;

function aQueryAnswering(answer: () => Promise<string[]>) {
  return { queryKey: bottles, queryFn: vi.fn<() => Promise<string[]>>(answer), staleTime: freshFor(aMinute) };
}

function aClientHolding(answeredAt: number) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottles, ["Laphroaig"], { updatedAt: answeredAt });
  return queryClient;
}

const secondsAgo = (seconds: number) => Date.now() - seconds * 1000;

async function timePasses(milliseconds: number): Promise<void> {
  const later = Date.now() + milliseconds;
  vi.spyOn(Date, "now").mockReturnValue(later);
  await Promise.resolve();
}

test("an answer is fresh within its time and stale after it", async () => {
  const queryClient = aClientHolding(Date.now());
  const options = aQueryAnswering(() => Promise.resolve(["Metaxa"]));

  await timePasses(aMinute - 1000);
  await expect(queryClient.query(options)).resolves.toEqual(["Laphroaig"]);

  await timePasses(1000);
  await expect(queryClient.query(options)).resolves.toEqual(["Metaxa"]);
});

test("an answer from an earlier visit is stale, however short ago", async () => {
  const startOfThisVisit = Date.now();
  const queryClient = aClientHolding(startOfThisVisit - aMinute / 2);

  await expect(queryClient.query(aQueryAnswering(() => Promise.resolve(["Metaxa"])))).resolves.toEqual(["Metaxa"]);
});

test("offline everything is fresh", async () => {
  const queryClient = aClientHolding(0);
  onlineManager.setOnline(false);
  const options = aQueryAnswering(() => Promise.resolve(["Metaxa"]));

  await expect(queryClient.query(options)).resolves.toEqual(["Laphroaig"]);
  expect(options.queryFn).not.toHaveBeenCalled();
});

test("asking again asks behind the data that is there", async () => {
  const queryClient = aClientHolding(Date.now());
  await timePasses(6000);
  const { promise, resolve } = deferred<string[]>();

  askAgain(
    queryClient,
    aQueryAnswering(() => promise),
  );

  expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig"]);
  resolve(["Metaxa"]);
  await waitFor(() => {
    expect(queryClient.getQueryData(bottles)).toEqual(["Metaxa"]);
  });
});

test("asking again joins a fetch already running", () => {
  const queryClient = aClientHolding(secondsAgo(3600));
  const options = aQueryAnswering(() => deferred<string[]>().promise);

  askAgain(queryClient, options);
  askAgain(queryClient, options);

  expect(options.queryFn).toHaveBeenCalledOnce();
});

test("asking again is silent when the answer is at most 5 seconds old", async () => {
  const queryClient = aClientHolding(Date.now());
  const options = aQueryAnswering(() => Promise.resolve(["Metaxa"]));

  await timePasses(4000);
  askAgain(queryClient, options);

  expect(options.queryFn).not.toHaveBeenCalled();
});

test("asking again is silent offline", () => {
  const queryClient = aClientHolding(0);
  onlineManager.setOnline(false);
  const options = aQueryAnswering(() => Promise.resolve(["Metaxa"]));

  askAgain(queryClient, options);

  expect(options.queryFn).not.toHaveBeenCalled();
});

test("a failure of asking again keeps the data and is not left unhandled", async () => {
  const queryClient = aClientHolding(secondsAgo(3600));

  askAgain(
    queryClient,
    aQueryAnswering(() => Promise.reject(new TypeError("Failed to fetch"))),
  );

  await waitFor(() => {
    expect(queryClient.getQueryState(bottles)?.status).toBe("error");
  });
  expect(queryClient.getQueryData(bottles)).toEqual(["Laphroaig"]);
});
