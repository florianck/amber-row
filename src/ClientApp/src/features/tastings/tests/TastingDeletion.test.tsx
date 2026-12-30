import { screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { expect, test } from "vitest";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { tastingHandlers } from "../tastingHandlers";
import { showTasting } from "./tastingPage";

test("offline, the Tasting stays readable but cannot be deleted", async () => {
  await showTasting();

  goOffline();

  expect(screen.getByRole("heading", { level: 2, name: "Vorbereitung" })).toBeVisible();
  expect(offlineStateOf(screen.getByRole("button", { name: "Tasting löschen" }))).toEqual(needingConnection);
});

test("deleting asks first, then leads back to the list and forgets the step", async () => {
  const deleted: string[] = [];
  rememberShownDram("t1", 2);
  const { person, router } = await showTasting();
  server.use(tastingHandlers.deletes("t1", deleted));

  await person.click(screen.getByRole("button", { name: "Tasting löschen" }));
  const sheet = await screen.findByRole("dialog", { name: "Tasting löschen?" });
  expect(sheet).toHaveTextContent("„Vom Obstgarten ans Lagerfeuer“ verschwindet endgültig.");
  expect(deleted).toEqual([]);
  await person.click(within(sheet).getByRole("button", { name: "Endgültig löschen" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c1/tastings");
    expect(router.history.length).toBe(1);
  });
  expect(deleted).toEqual(["t1"]);
  expect(lastShownDram("t1")).toBeUndefined();
  expect(await screen.findByText("Tasting gelöscht")).toBeVisible();
});

test("a deletion the server refuses keeps the sheet open and says why", async () => {
  const { person, router } = await showTasting();
  server.use(tastingHandlers.refusesDeletion("t1"));

  await person.click(screen.getByRole("button", { name: "Tasting löschen" }));
  await person.click(await screen.findByRole("button", { name: "Endgültig löschen" }));

  expect(await screen.findByText("Dieses Tasting gibt es nicht mehr.")).toBeVisible();
  expect(router.state.location.pathname).toBe("/tastings/t1");
});

test("a running deletion says so and cannot be sent twice, and the sheet can be left", async () => {
  const { person } = await showTasting();
  server.use(http.delete("*/api/tastings/t1", () => delay("infinite")));
  await person.click(screen.getByRole("button", { name: "Tasting löschen" }));
  const sheet = await screen.findByRole("dialog", { name: "Tasting löschen?" });

  await person.click(within(sheet).getByRole("button", { name: "Endgültig löschen" }));

  expect(within(sheet).getByRole("button", { name: "Wird gelöscht …" })).toHaveAttribute("aria-disabled", "true");
  expect(within(sheet).getByRole("button", { name: "Abbrechen" })).toBeEnabled();
});
