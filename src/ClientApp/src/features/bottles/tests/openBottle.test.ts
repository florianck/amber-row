import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { bottleQueries } from "../bottleQueries";
import { openBottle } from "../openBottle";

test("opening a Bottle loads it", async () => {
  const bottle = aBottle({ id: "b1" });
  server.use(bottleHandlers.detail(bottle));
  const queryClient = createTestQueryClient();

  await openBottle(queryClient, "b1");

  expect(queryClient.getQueryData(bottleQueries.detail("b1").queryKey)).toEqual(bottle);
});

test("a Bottle the server does not find is not found", async () => {
  server.use(bottleHandlers.notFound("b9"));

  const opened = openBottle(createTestQueryClient(), "b9");

  await expect(opened).rejects.toSatisfy(isNotFound);
});

test("any other failure stays a failure", async () => {
  server.use(http.get("*/api/bottles/b2", () => new HttpResponse(null, { status: 500 })));

  await expect(openBottle(createTestQueryClient(), "b2")).rejects.toEqual(new AppError(500, undefined));
});

test("a Bottle seen before opens at once, while the server is asked again", async () => {
  server.use(http.get("*/api/bottles/b1", () => delay("infinite")));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(bottleQueries.detail("b1").queryKey, aBottle({ id: "b1" }));

  await expect(openBottle(queryClient, "b1")).resolves.toBeUndefined();
  expect(queryClient.getQueryState(bottleQueries.detail("b1").queryKey)?.fetchStatus).toBe("fetching");
});
