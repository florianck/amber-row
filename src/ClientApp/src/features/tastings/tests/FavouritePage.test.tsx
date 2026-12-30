import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { lastShownDram, rememberShownDram } from "../../../state/lastShownDram";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { server } from "../../../testing/server";
import { aDram, tastingHandlers } from "../tastingHandlers";
import { anEvening, heading, openAt, overview } from "./guidePage";

const question = "Welcher war euer Favorit?";
const done = { completedAt: "2026-12-01T22:00:00Z" };

async function showFavourite(tasting = anEvening(), path = "/tastings/t1/favourite") {
  server.use(tastingHandlers.detail(tasting));
  const shown = openAt(path);
  await screen.findByRole("heading", { level: 1, name: question });
  return shown;
}

function completesWith(favouriteDramId: string | null) {
  const received: unknown[] = [];
  server.use(tastingHandlers.completes(anEvening({ ...done, favouriteDramId }), received));
  return received;
}

const confirm = () => screen.getByRole("button", { name: "Favorit festhalten" });
const without = () => screen.getByRole("button", { name: "Ohne Favorit abschließen" });
const choice = (name: string) => screen.getByRole("radio", { name: new RegExp(name, "u") });

test("each Dram is one choice, none taken yet", async () => {
  await showFavourite();

  expect(screen.getAllByRole("radio")).toHaveLength(3);
  expect(choice("Aberlour 16")).not.toBeChecked();
  expect(choice("Aberlour 16")).toHaveAccessibleName(/Probe 2 · Islay/u);
  expect(confirm()).toHaveAttribute("aria-disabled", "true");
  expect(without()).toBeEnabled();
  expect(heading()).toHaveFocus();
});

test("choosing sends nothing", async () => {
  const { person } = await showFavourite();
  const received = completesWith("d2");

  await person.click(choice("Aberlour 16"));
  await person.click(choice("Lagavulin 16"));

  expect(choice("Lagavulin 16")).toBeChecked();
  expect(confirm()).not.toHaveAttribute("aria-disabled", "true");
  expect(received).toEqual([]);
});

test("the chosen Favourite completes the evening, which ends warmly", async () => {
  const { person, router } = await showFavourite();
  const received = completesWith("d2");
  rememberShownDram("t1", 3);

  await person.click(choice("Aberlour 16"));
  await person.click(confirm());

  await overview();
  expect(screen.getByText("Schön war’s.")).toBeVisible();
  expect(screen.getByText(/Flasche leer geworden\?/u)).toBeVisible();
  expect(screen.getByText("Favorit des Abends")).toBeVisible();
  expect(heading()).toHaveFocus();
  expect(received).toEqual([{ favouriteDramId: "d2" }]);
  expect(lastShownDram("t1")).toBeUndefined();
  expect(router.history.length).toBe(1);
});

test("the evening can end without a Favourite", async () => {
  const { person } = await showFavourite();
  const received = completesWith(null);

  await person.click(without());

  await overview();
  expect(screen.getByText("Schön war’s.")).toBeVisible();
  expect(screen.queryByText("Favorit des Abends")).not.toBeInTheDocument();
  expect(received).toEqual([{ favouriteDramId: null }]);
});

test("a second tap completes only once", async () => {
  const { person } = await showFavourite();
  const received = completesWith(null);

  await person.dblClick(without());

  await overview();
  expect(received).toHaveLength(1);
});

test("offline, a Favourite can be chosen but not kept", async () => {
  const { person } = await showFavourite();
  goOffline();

  await person.click(choice("Aberlour 16"));

  expect(choice("Aberlour 16")).toBeChecked();
  expect(offlineStateOf(confirm())).toEqual(needingConnection);
  expect(offlineStateOf(without())).toEqual(needingConnection);
});

test("a dropped connection keeps the choice, and trying again completes", async () => {
  const { person } = await showFavourite();
  server.use(http.put("*/api/tastings/t1/completion", () => HttpResponse.error(), { once: true }));
  await person.click(choice("Aberlour 16"));
  await person.click(confirm());

  expect(await screen.findByRole("alert")).toHaveTextContent("Das hat nicht geklappt.");
  expect(choice("Aberlour 16")).toBeChecked();
  const received = completesWith("d2");
  await person.click(confirm());

  await overview();
  expect(received).toEqual([{ favouriteDramId: "d2" }]);
});

test("when only the answer got lost, the completed evening is shown", async () => {
  const { person } = await showFavourite();
  server.use(
    http.put("*/api/tastings/t1/completion", () => {
      server.use(tastingHandlers.detail(anEvening(done)));
      return HttpResponse.error();
    }),
  );

  await person.click(without());

  await overview();
  expect(screen.getByText("Schön war’s.")).toBeVisible();
});

test("a chosen Dram that another member removed is no longer chosen", async () => {
  const { person } = await showFavourite();
  const changed = anEvening();
  changed.drams.splice(1, 1);
  server.use(
    tastingHandlers.detail(changed),
    tastingHandlers.refusesCompletion("t1", "tastings.favourite-unknown", 400),
  );
  await person.click(choice("Aberlour 16"));
  await person.click(confirm());

  await waitFor(() => {
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });
  expect(confirm()).toHaveAttribute("aria-disabled", "true");
});

test("a Completed Tasting is not asked for its Favourite again", async () => {
  server.use(tastingHandlers.detail(anEvening(done)));
  const { router } = openAt("/tastings/t1/favourite");

  await overview();

  expect(router.state.location.pathname).toBe("/tastings/t1");
  expect(screen.queryByText("Schön war’s.")).not.toBeInTheDocument();
  expect(router.history.length).toBe(1);
});

test("the back button leads to the last Dram", async () => {
  const { person } = await showFavourite();

  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Probe 3 von 3: Lagavulin 16" })).toBeVisible();
});

test("a Dram whose Bottle is gone can still be the Favourite", async () => {
  const tasting = anEvening({
    drams: [aDram({ id: "d1", bottleId: null, available: false, region: null, country: null })],
  });
  await showFavourite(tasting);

  expect(choice("Lagavulin 16")).toHaveAccessibleName(/Probe 1/u);
});
