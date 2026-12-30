import { isNotFound } from "@tanstack/react-router";
import { HttpResponse, http } from "msw";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { openTasting } from "../openTasting";
import { aTasting, tastingHandlers } from "../tastingHandlers";

test("opening a Tasting loads it", async () => {
  server.use(tastingHandlers.detail(aTasting()));
  const queryClient = createTestQueryClient();

  await openTasting(queryClient, "t1");

  expect(queryClient.getQueryData(["tastings", "detail", "t1"])).toEqual(aTasting());
});

test("a Tasting the server does not find is not found", async () => {
  server.use(tastingHandlers.notFound("t9"));

  await expect(openTasting(createTestQueryClient(), "t9")).rejects.toSatisfy(isNotFound);
});

test("a Tasting never loaded on this device fails to open without a connection", async () => {
  server.use(http.get("*/api/tastings/t1", () => HttpResponse.error()));

  await expect(openTasting(createTestQueryClient(), "t1")).rejects.toSatisfy((error) => !isNotFound(error));
});

test("a Tasting seen in an earlier visit opens at once, also without a connection", async () => {
  server.use(http.get("*/api/tastings/t1", () => HttpResponse.error()));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(["tastings", "detail", "t1"], aTasting(), { updatedAt: 0 });

  await expect(openTasting(queryClient, "t1")).resolves.toBeUndefined();
});
