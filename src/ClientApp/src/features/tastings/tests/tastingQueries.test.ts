import { type QueryClient } from "@tanstack/react-query";
import { http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { deferred } from "../../../testing/deferred";
import { freshnessOf } from "../../../testing/freshnessOf";
import { server } from "../../../testing/server";
import { aListedTasting, aTasting, aTastingAllowance, tastingHandlers } from "../tastingHandlers";
import { tastingQueries } from "../tastingQueries";

test("a Cabinet's list is its Tastings as the server lists them", async () => {
  const tastings = [aListedTasting({ id: "t1" }), aListedTasting({ id: "t2" })];
  server.use(tastingHandlers.list("c1", tastings));

  await expect(createTestQueryClient().query(tastingQueries.list("c1"))).resolves.toEqual(tastings);
});

test("the detail is one Tasting by its id", async () => {
  const tasting = aTasting({ id: "t1" });
  server.use(tastingHandlers.detail(tasting));

  await expect(createTestQueryClient().query(tastingQueries.detail("t1"))).resolves.toEqual(tasting);
});

test("a Tasting the server does not find fails as not found", async () => {
  server.use(tastingHandlers.notFound("t9"));

  await expect(createTestQueryClient().query(tastingQueries.detail("t9"))).rejects.toEqual(
    new AppError(404, "tastings.not-found"),
  );
});

test("the Tasting Allowance is what is left this month", async () => {
  const allowance = aTastingAllowance({ remaining: 3 });
  server.use(tastingHandlers.allowance(allowance));

  await expect(createTestQueryClient().query(tastingQueries.allowance())).resolves.toEqual(allowance);
});

test("lists are keyed by Cabinet and details by Tasting id alone, below all Tastings", () => {
  expect(tastingQueries.all).toEqual(["tastings"]);
  expect(tastingQueries.lists()).toEqual(["tastings", "list"]);
  expect(tastingQueries.list("c1").queryKey).toEqual(["tastings", "list", "c1"]);
  expect(tastingQueries.details()).toEqual(["tastings", "detail"]);
  expect(tastingQueries.detail("t1").queryKey).toEqual(["tastings", "detail", "t1"]);
  expect(tastingQueries.allowance().queryKey).toEqual(["tastings", "allowance"]);
});

test.each([
  ["a Cabinet's Tastings", tastingQueries.list("c1"), { staleTime: 30_000, refetchOnReturn: true }],
  ["one Tasting", tastingQueries.detail("t1"), { staleTime: 60_000, refetchOnReturn: true }],
  ["the Tasting Allowance", tastingQueries.allowance(), { staleTime: 300_000, refetchOnReturn: false }],
])("how long %s is fresh and whether a return to the app asks again", (_, options, freshness) => {
  expect(freshnessOf(options)).toEqual(freshness);
});

async function cancelledWhileWaiting(url: string, load: (queryClient: QueryClient) => Promise<unknown>) {
  const requested = deferred<null>();
  const aborted = new Promise<string>((resolve) => {
    server.use(
      http.get(url, ({ request }) => {
        request.signal.addEventListener("abort", () => {
          resolve("aborted");
        });
        requested.resolve(null);
        return new Promise<Response>(() => {});
      }),
    );
  });
  const queryClient = createTestQueryClient();
  const loading = load(queryClient).catch(() => null);
  await requested.promise;

  await queryClient.cancelQueries();

  await loading;
  return aborted;
}

test.each([
  ["a Cabinet's list", "*/api/cabinets/c1/tastings", (client: QueryClient) => client.query(tastingQueries.list("c1"))],
  ["a Tasting", "*/api/tastings/t1", (client: QueryClient) => client.query(tastingQueries.detail("t1"))],
  ["the Allowance", "*/api/tastings/allowance", (client: QueryClient) => client.query(tastingQueries.allowance())],
])("leaving %s cancels its request", async (_, url, load) => {
  await expect(cancelledWhileWaiting(url, load)).resolves.toBe("aborted");
});
