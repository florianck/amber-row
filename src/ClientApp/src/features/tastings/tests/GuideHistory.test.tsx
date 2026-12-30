import { screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { server } from "../../../testing/server";
import { tastingHandlers } from "../tastingHandlers";
import { anEvening, heading, openAt, showGuide, overview } from "./guidePage";

afterEach(() => {
  localStorage.clear();
});

async function reaches(name: RegExp) {
  await waitFor(() => {
    expect(heading()).toHaveAccessibleName(name);
  });
}

async function startedFromTheList() {
  server.use(tastingHandlers.detail(anEvening()));
  const shown = openAt("/");
  await shown.person.click(await screen.findByRole("link", { name: "Zum Tasting" }));
  await shown.person.click(await screen.findByRole("link", { name: "Tasting starten" }));
  await reaches(/Probe 1 von 3/u);
  return shown;
}

test("Back is the previous Dram", async () => {
  const { person, router } = await startedFromTheList();
  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await reaches(/Probe 2 von 3/u);

  router.history.back();

  await reaches(/Probe 1 von 3/u);
  expect(router.state.location.search).toEqual({ dram: 1 });
});

test("the back button goes the same way as the system's Back", async () => {
  const { person, router } = await startedFromTheList();
  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await reaches(/Probe 2 von 3/u);

  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));
  await reaches(/Probe 1 von 3/u);
  await person.click(screen.getByRole("link", { name: "Zurück zum Tasting" }));

  expect(await overview()).toBeVisible();
  router.history.back();
  expect(await screen.findByRole("link", { name: "Zum Tasting" })).toBeVisible();
});

test("closing returns to the Tasting, and Back does not fall into the guide again", async () => {
  const { person, router } = await startedFromTheList();
  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await reaches(/Probe 2 von 3/u);
  await person.click(screen.getByRole("link", { name: "Probe 3: Lagavulin 16" }));
  await reaches(/Probe 3 von 3/u);

  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));

  expect(await overview()).toBeVisible();
  router.history.back();
  expect(await screen.findByRole("link", { name: "Zum Tasting" })).toBeVisible();
});

test("a guide opened directly goes back a Dram and closes to the Tasting", async () => {
  const { person, router } = await showGuide("?dram=3");

  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));
  await reaches(/Probe 2 von 3/u);
  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));

  expect(await overview()).toBeVisible();
  expect(router.history.length).toBe(1);
});

test("the glass in hand adds no step to go back over", async () => {
  const { person, router } = await startedFromTheList();
  const steps = router.history.length;

  await person.click(screen.getByRole("link", { name: "Probe 1: Glenfiddich 12" }));
  await person.click(screen.getByRole("link", { name: "Tasting verlassen" }));

  expect(await overview()).toBeVisible();
  expect(router.history.length).toBe(steps);
  router.history.back();
  expect(await screen.findByRole("link", { name: "Zum Tasting" })).toBeVisible();
});

test("after jumping ahead, the back button goes to the Dram before, not to the one left", async () => {
  const { person, router } = await startedFromTheList();
  await person.click(screen.getByRole("link", { name: "Probe 3: Lagavulin 16" }));
  await reaches(/Probe 3 von 3/u);

  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));

  await reaches(/Probe 2 von 3/u);
  expect(router.state.location.search).toEqual({ dram: 2 });
});

test("the back button uses up the step, so the Tasting is one Back away", async () => {
  const { person, router } = await startedFromTheList();
  await person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await reaches(/Probe 2 von 3/u);
  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));
  await reaches(/Probe 1 von 3/u);

  router.history.back();

  expect(await overview()).toBeVisible();
});

async function walkedToTheFavourite() {
  const shown = await startedFromTheList();
  await shown.person.click(screen.getByRole("link", { name: "Weiter zu Probe 2" }));
  await reaches(/Probe 2 von 3/u);
  await shown.person.click(screen.getByRole("link", { name: "Weiter zu Probe 3" }));
  await reaches(/Probe 3 von 3/u);
  await shown.person.click(screen.getByRole("link", { name: "Zum Favoriten" }));
  await reaches(/Welcher war euer Favorit/u);
  return shown;
}

test("the Favourite's back button uses up its step like the system's Back", async () => {
  const { person, router } = await walkedToTheFavourite();

  await person.click(screen.getByRole("link", { name: "Vorherige Probe" }));
  await reaches(/Probe 3 von 3/u);
  router.history.back();

  await reaches(/Probe 2 von 3/u);
  expect(router.state.location.search).toEqual({ dram: 2 });
});

test("after completing, Back does not return to the choice, and reading again closes onto the look back", async () => {
  const { person, router } = await walkedToTheFavourite();
  const done = anEvening({ completedAt: "2026-12-01T22:00:00Z" });
  server.use(tastingHandlers.completes(done), tastingHandlers.detail(done));

  await person.click(screen.getByRole("button", { name: "Ohne Favorit abschließen" }));
  await overview();
  router.history.back();
  await reaches(/Probe 3 von 3/u);
  router.history.forward();
  await overview();
  await person.click(screen.getByRole("link", { name: "Texte noch einmal lesen" }));
  await reaches(/Probe 1 von 3/u);
  await person.click(screen.getByRole("link", { name: "Zurück zum Tasting" }));

  expect(await overview()).toBeVisible();
});
