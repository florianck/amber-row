import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aMenu, aMenuBottle, menuHandlers } from "../menuHandlers";
import { menuQueries } from "../menuQueries";
import { openMenu, openMenuBottle } from "../openMenu";

const menu = aMenu({ sections: [{ spiritCategory: "gin", bottles: [aMenuBottle({ id: "b1" })] }] });

test("opening a Menu loads it", async () => {
  server.use(menuHandlers.menu("c1", menu));
  const queryClient = createTestQueryClient();

  await expect(openMenu(queryClient, "c1")).resolves.toEqual(menu);
  expect(queryClient.getQueryData(menuQueries.detail("c1").queryKey)).toEqual(menu);
});

test("an unknown or deleted Cabinet has no Menu", async () => {
  server.use(menuHandlers.notFound("c1"));

  await expect(openMenu(createTestQueryClient(), "c1")).rejects.toSatisfy(isNotFound);
});

test("any other failure stays a failure", async () => {
  server.use(http.get("*/api/menus/c1", () => new HttpResponse(null, { status: 500 })));

  await expect(openMenu(createTestQueryClient(), "c1")).rejects.toBeInstanceOf(AppError);
});

test("a Bottle on the Menu opens, one not on it is not found", async () => {
  server.use(menuHandlers.menu("c1", menu));
  const queryClient = createTestQueryClient();

  await expect(openMenuBottle(queryClient, "c1", "b1")).resolves.toBeUndefined();
  await expect(openMenuBottle(queryClient, "c1", "b2")).rejects.toSatisfy(isNotFound);
});
