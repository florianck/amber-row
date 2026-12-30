import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, expect, test, vi } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { deferred } from "../../../testing/deferred";
import { server } from "../../../testing/server";
import { followSuggestion, suggestionNow, takeArrival } from "../suggestion";
import { aTasting } from "../tastingHandlers";
import { tastingMutations } from "../tastingMutations";

const request = { cabinetId: "c1", wanted: { bottleCount: 3, tasters: 4 } };

afterEach(() => {
  vi.useRealTimers();
});

function answering() {
  const answer = deferred<Response>();
  server.use(http.post("*/api/cabinets/c1/tastings/suggested", () => answer.promise));
  return answer;
}

function ask(queryClient: QueryClient) {
  const observer = new MutationObserver(queryClient, tastingMutations.suggest(queryClient));
  observer.mutate(request).catch(() => {});
}

const status = () => suggestionNow().status;

const longer = () => {
  const flow = suggestionNow();
  return flow.status === "asking" && flow.takingLonger;
};

test("after 45 seconds it is taking longer, and leaving forgets it", async () => {
  answering();
  const queryClient = createTestQueryClient();
  vi.useFakeTimers();
  const leave = followSuggestion(queryClient, () => {});
  ask(queryClient);
  await vi.advanceTimersByTimeAsync(44_000);
  expect(longer()).toBe(false);

  await vi.advanceTimersByTimeAsync(1000);
  expect(longer()).toBe(true);

  leave();
  expect(status()).toBe("idle");
});

test("leaving before the 45 seconds leaves no timer behind", async () => {
  answering();
  const queryClient = createTestQueryClient();
  vi.useFakeTimers();
  const leave = followSuggestion(queryClient, () => {});
  ask(queryClient);
  await vi.advanceTimersByTimeAsync(1000);

  leave();

  expect(vi.getTimerCount()).toBe(0);
});

test("returning counts the 45 seconds from when it was asked", async () => {
  answering();
  const queryClient = createTestQueryClient();
  vi.useFakeTimers();
  ask(queryClient);
  await vi.advanceTimersByTimeAsync(40_000);

  const leave = followSuggestion(queryClient, () => {});
  expect(suggestionNow()).toEqual({
    status: "asking",
    request,
    takingLonger: false,
    arrived: false,
  });
  await vi.advanceTimersByTimeAsync(5000);

  expect(longer()).toBe(true);
  leave();
});

test("the answer arrives once, and the timer goes with it", async () => {
  const answer = answering();
  const queryClient = createTestQueryClient();
  const arrived: string[] = [];
  const leave = followSuggestion(queryClient, (tastingId) => {
    arrived.push(tastingId);
  });
  ask(queryClient);
  await vi.waitFor(() => {
    expect(status()).toBe("asking");
  });

  answer.resolve(HttpResponse.json(aTasting(), { status: 201 }));
  await vi.waitFor(() => {
    expect(arrived).toEqual(["t1"]);
  });
  queryClient.getMutationCache().clear();

  expect(takeArrival("t2")).toBe(false);
  expect(takeArrival("t1")).toBe(true);
  expect(takeArrival("t1")).toBe(false);
  expect(arrived).toEqual(["t1"]);
  leave();
});

const problem = (code: string | null, httpStatus: number) =>
  code === null
    ? new HttpResponse("Gateway", { status: httpStatus })
    : HttpResponse.json(
        { code },
        {
          status: httpStatus,
          headers: { "Content-Type": "application/problem+json" },
        },
      );

test.each([
  [() => problem("tastings.suggestion-failed", 503), { status: "failed", request, problem: "errors.suggestionFailed" }],
  [() => problem("tastings.too-few-bottles", 409), { status: "failed", request, problem: "errors.tooFewBottles" }],
  [() => problem(null, 400), { status: "failed", request, problem: "errors.unexpected" }],
  [() => problem("tastings.allowance-used-up", 409), { status: "allowanceUsedUp", request }],
  [() => problem("tastings.budget-used-up", 409), { status: "budgetUsedUp", request }],
  [() => problem(null, 500), { status: "interrupted", request }],
  [() => problem(null, 504), { status: "interrupted", request }],
  [() => HttpResponse.error(), { status: "interrupted", request }],
])("a failed request ends as what it was (%#)", async (response, expected) => {
  server.use(http.post("*/api/cabinets/c1/tastings/suggested", response));
  const queryClient = createTestQueryClient();
  const arrived: string[] = [];
  const leave = followSuggestion(queryClient, (tastingId) => {
    arrived.push(tastingId);
  });

  ask(queryClient);

  await vi.waitFor(() => {
    expect(suggestionNow()).toEqual(expected);
  });
  expect(arrived).toEqual([]);
  leave();
});
