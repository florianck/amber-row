import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { BuildStatus } from "../BuildStatus";
import { aStatusReport, statusHandlers } from "../statusHandlers";

test("shows the running build version and the database schema", async () => {
  server.use(
    statusHandlers.current(aStatusReport({ version: "1.4.0+3f2a9c1", schema: "20261129212639_InitialSchema" })),
  );

  renderWithProviders(<BuildStatus />);

  expect(await screen.findByText("1.4.0+3f2a9c1")).toBeVisible();
  expect(screen.getByText("20261129212639_InitialSchema")).toBeVisible();
  expect(screen.getByText("Version")).toBeVisible();
  expect(screen.getByText("Schema")).toBeVisible();
});
