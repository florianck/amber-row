import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aBottle, bottleHandlers } from "../bottleHandlers";
import { openBottle, openCurrentBottle } from "../openBottle";
import { answeredAWhileAgo, watchRequests } from "../../../testing/taps";

test("opening a Bottle loads it", async () => {
  const bottle = aBottle({ id: "b1" });
  server.use(bottleHandlers.detail(bottle));
  const queryClient = createTestQueryClient();

  await openBottle(queryClient, "b1");

  expect(queryClient.getQueryData(["bottles", "detail", "b1"])).toEqual(bottle);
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

test("a Bottle seen in an earlier visit opens at once, while the server is asked again", async () => {
  server.use(http.get("*/api/bottles/b1", () => delay("infinite")));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["bottles", "detail", "b1"], aBottle({ id: "b1" }), { updatedAt: 0 });

  await expect(openBottle(queryClient, "b1")).resolves.toBeUndefined();
  expect(queryClient.getQueryState(["bottles", "detail", "b1"])?.fetchStatus).toBe("fetching");
});

test("the edit form waits for the current Bottle", async () => {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", name: "Renamed elsewhere" })));
  const queryClient = answeredAWhileAgo([["bottles", "detail", "b1"], aBottle({ id: "b1" })]);

  await openCurrentBottle(queryClient, "b1");

  expect(queryClient.getQueryData(["bottles", "detail", "b1"])).toMatchObject({ name: "Renamed elsewhere" });
});

test("the edit form opens at once on a Bottle answered a moment ago", async () => {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["bottles", "detail", "b1"], aBottle({ id: "b1" }));
  const asked = watchRequests();

  await openCurrentBottle(queryClient, "b1");

  expect(asked).toEqual([]);
});
