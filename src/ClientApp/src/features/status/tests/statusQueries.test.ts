import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { server } from "../../../testing/server";
import { aStatusReport, statusHandlers } from "../statusHandlers";
import { statusQueries } from "../statusQueries";

test("the current status is the build version and schema the API reports", async () => {
  server.use(statusHandlers.current(aStatusReport({ version: "2.0.0+abc1234", schema: "20270101000000_AddBottles" })));

  const status = await createTestQueryClient().fetchQuery(statusQueries.current());

  expect(status).toEqual({ version: "2.0.0+abc1234", schema: "20270101000000_AddBottles" });
});
