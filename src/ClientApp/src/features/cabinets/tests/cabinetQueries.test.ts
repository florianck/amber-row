import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";
import { cabinetQueries } from "../cabinetQueries";
import { freshnessOf } from "../../../testing/freshnessOf";

const home = aCabinet({ id: "c1", name: "Zuhause" });
const office = aCabinet({ id: "c2", name: "Büro" });

test("the list is the signed-in Owner's Cabinets as the server lists them", async () => {
  server.use(cabinetHandlers.list([office, home]));

  await expect(createTestQueryClient().query(cabinetQueries.list())).resolves.toEqual([office, home]);
});

test("one Cabinet is read from the list by its id", async () => {
  server.use(cabinetHandlers.list([office, home]));

  await expect(createTestQueryClient().query(cabinetQueries.detail("c1"))).resolves.toEqual(home);
});

test("a Cabinet the list does not hold is none", async () => {
  server.use(cabinetHandlers.list([office]));

  await expect(createTestQueryClient().query(cabinetQueries.detail("c9"))).resolves.toBeNull();
});

test("the keys go from all Cabinets to lists and details, so each level invalidates what is below it", () => {
  expect(cabinetQueries.all).toEqual(["cabinets"]);
  expect(cabinetQueries.lists()).toEqual(["cabinets", "list"]);
  expect(cabinetQueries.list().queryKey).toEqual(["cabinets", "list"]);
  expect(cabinetQueries.detail("c1").queryKey).toEqual(["cabinets", "list"]);
  expect(cabinetQueries.details()).toEqual(["cabinets", "detail"]);
  expect(cabinetQueries.members("c1").queryKey).toEqual(["cabinets", "detail", "c1", "members"]);
});

test.each([
  ["the list of Cabinets", cabinetQueries.list(), { staleTime: 300_000, refetchOnReturn: false }],
  ["one Cabinet", cabinetQueries.detail("c1"), { staleTime: 300_000, refetchOnReturn: false }],
  ["the Members", cabinetQueries.members("c1"), { staleTime: 30_000, refetchOnReturn: true }],
])("how long %s is fresh and whether a return to the app asks again", (_, options, freshness) => {
  expect(freshnessOf(options)).toEqual(freshness);
});
