import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aMenu, aMenuBottle, aMenuLink, menuHandlers } from "../menuHandlers";
import { menuQueries } from "../menuQueries";
import { freshnessOf } from "../../../testing/freshnessOf";

const metaxa = aMenuBottle({ id: "b1" });
const menu = aMenu({ sections: [{ spiritCategory: "brandy-and-cognac", bottles: [metaxa] }] });

test("each Cabinet's Menu and Menu link are cached under the Menus root key", () => {
  expect(menuQueries.detail("c1").queryKey).toEqual(["menus", "detail", "c1"]);
  expect(menuQueries.bottle("c1", "b1").queryKey).toEqual(["menus", "detail", "c1"]);
  expect(menuQueries.link("c1").queryKey).toEqual(["menus", "link", "c1"]);
});

test("the Menu and the Menu link are read from the API", async () => {
  server.use(menuHandlers.menu("c1", menu), menuHandlers.link("c1"));
  const queryClient = createTestQueryClient();

  await expect(queryClient.query(menuQueries.detail("c1"))).resolves.toEqual(menu);
  await expect(queryClient.query(menuQueries.link("c1"))).resolves.toEqual(aMenuLink("c1"));
});

test("a Bottle is found on its Menu, a Bottle not on it is not", async () => {
  server.use(menuHandlers.menu("c1", menu));
  const queryClient = createTestQueryClient();

  await expect(queryClient.query(menuQueries.bottle("c1", "b1"))).resolves.toEqual(metaxa);
  await expect(queryClient.query(menuQueries.bottle("c1", "b2"))).resolves.toBeNull();
});

test.each([
  ["a Menu", menuQueries.detail("c1"), { staleTime: 60_000, refetchOnReturn: true }],
  ["a Bottle on its Menu", menuQueries.bottle("c1", "b1"), { staleTime: 60_000, refetchOnReturn: true }],
  ["a Menu link", menuQueries.link("c1"), { staleTime: "static", refetchOnReturn: false }],
])("how long %s is fresh and whether a return to the app asks again", (_, options, freshness) => {
  expect(freshnessOf(options)).toEqual(freshness);
});
