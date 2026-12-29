import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aStatusReport, statusHandlers } from "../statusHandlers";
import { statusQueries } from "../statusQueries";
import { freshnessOf } from "../../../testing/freshnessOf";

test("the current status is the build version and schema the API reports", async () => {
  server.use(statusHandlers.current(aStatusReport({ version: "2.0.0+abc1234", schema: "20270101000000_AddBottles" })));

  const status = await createTestQueryClient().query(statusQueries.current());

  expect(status).toEqual({ version: "2.0.0+abc1234", schema: "20270101000000_AddBottles" });
});

test("a failing status call is the app's one error type", async () => {
  server.use(statusHandlers.fails(503));

  await expect(createTestQueryClient().query(statusQueries.current())).rejects.toMatchObject({
    name: "AppError",
    status: 503,
  });
});

test("the build status never changes within a visit", () => {
  expect(freshnessOf(statusQueries.current())).toEqual({ staleTime: "static", refetchOnReturn: false });
});
