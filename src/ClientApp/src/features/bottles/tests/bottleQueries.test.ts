import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aBottle, aListedBottle, bottleHandlers } from "../bottleHandlers";
import { bottleQueries } from "../bottleQueries";
import { freshnessOf } from "../../../testing/freshnessOf";

test("a Cabinet's list is its Bottles as the server lists them", async () => {
  const bottles = [aListedBottle({ id: "b1", name: "Lagavulin 16" }), aListedBottle({ id: "b2" })];
  server.use(bottleHandlers.list("c1", bottles));

  await expect(createTestQueryClient().query(bottleQueries.list("c1"))).resolves.toEqual(bottles);
});

test("the detail is one Bottle by its id", async () => {
  const bottle = aBottle({ id: "b1" });
  server.use(bottleHandlers.detail(bottle));

  await expect(createTestQueryClient().query(bottleQueries.detail("b1"))).resolves.toEqual(bottle);
});

test("a Bottle the server does not find fails as not found", async () => {
  server.use(bottleHandlers.notFound("b9"));

  await expect(createTestQueryClient().query(bottleQueries.detail("b9"))).rejects.toEqual(
    new AppError(404, "bottles.not-found"),
  );
});

test("lists are keyed by Cabinet and details by Bottle id alone, below all Bottles", () => {
  expect(bottleQueries.all).toEqual(["bottles"]);
  expect(bottleQueries.lists()).toEqual(["bottles", "list"]);
  expect(bottleQueries.list("c1").queryKey).toEqual(["bottles", "list", "c1"]);
  expect(bottleQueries.details()).toEqual(["bottles", "detail"]);
  expect(bottleQueries.detail("b1").queryKey).toEqual(["bottles", "detail", "b1"]);
});

test.each([
  ["a Cabinet's Bottles", bottleQueries.list("c1"), { staleTime: 30_000, refetchOnReturn: true }],
  ["one Bottle", bottleQueries.detail("b1"), { staleTime: 60_000, refetchOnReturn: true }],
])("how long %s is fresh and whether a return to the app asks again", (_, options, freshness) => {
  expect(freshnessOf(options)).toEqual(freshness);
});
