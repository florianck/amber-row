import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { aDram, aTasting } from "../tastingHandlers";
import { lineUp, showTasting } from "./tastingPage";

const byHandAdvice = "Rauchige und sehr kräftige Whiskys kommen am besten ans Ende.";

test("a suggested Tasting shows its title, thread and the evening at a glance", async () => {
  await showTasting();

  expect(screen.getByText("Whisky-Tasting")).toBeVisible();
  expect(screen.getByText("Von hell nach rauchig.")).toBeVisible();
  expect(screen.getByText("2 Proben · 4 Personen · je 2 cl")).toBeVisible();
  expect(screen.queryByText("Von Hand zusammengestellt")).not.toBeInTheDocument();
  expect(screen.queryByText(byHandAdvice)).not.toBeInTheDocument();
});

test("the Line-up lists each Dram with its place, facts and position hint", async () => {
  await showTasting();

  expect(screen.getByRole("heading", { level: 2, name: "Reihenfolge" })).toBeVisible();
  const [first, second, ...others] = lineUp();
  expect(others).toEqual([]);
  expect(first).toHaveTextContent(/^1Glenfiddich 12Single Malt · 16 Jahre · 43 %Ein guter Einstieg$/u);
  expect(second).toHaveTextContent(/^2Lagavulin 16Single Malt · 16 Jahre · 43 %Rauch wirkt lange nach/u);
});

test("the photos of all Drams are loaded at once, so the guide has them offline", async () => {
  await showTasting(
    aTasting({
      drams: [
        aDram({ id: "d1", photoUrl: "https://photos.test/one.jpg" }),
        aDram({ id: "d2", photoUrl: "https://photos.test/two.jpg" }),
      ],
    }),
  );

  const photos = lineUp().map((row) => row.querySelector("img"));
  expect(photos.map((photo) => photo?.getAttribute("src"))).toEqual([
    "https://photos.test/one.jpg",
    "https://photos.test/two.jpg",
  ]);
  expect(photos.map((photo) => photo?.getAttribute("loading"))).toEqual([null, null]);
});

test("a Dram without photo, age or ABV shows the drawn bottle and only what is known", async () => {
  await showTasting(
    aTasting({
      drams: [aDram({ name: "Ohne Angaben", style: null, ageInYears: null, alcoholByVolume: null, smoke: "none" })],
    }),
  );

  const [only] = lineUp();
  expect(only?.querySelector("img")).toBeNull();
  expect(only?.querySelector("svg")).not.toBeNull();
  expect(only).toHaveTextContent(/^1Ohne Angaben$/u);
});

test("a Dram whose Bottle is gone says so", async () => {
  await showTasting(aTasting({ drams: [aDram({ id: "d1" }), aDram({ id: "d2", bottleId: null, available: false })] }));

  const [kept, gone] = lineUp().map((row) => within(row).queryByText("Nicht mehr im Barschrank"));
  expect(kept).toBeNull();
  expect(gone).toBeVisible();
});

test("a Dram whose Bottle is gone links to the editor to swap it", async () => {
  await showTasting(aTasting({ drams: [aDram({ id: "d1" }), aDram({ id: "d2", bottleId: null, available: false })] }));

  const swap = screen.getByRole("link", { name: /austauschen$/u });
  expect(swap).toHaveTextContent("Austauschen");
  expect(swap).toHaveAttribute("href", "/tastings/t1/line-up");
});

test("a completed Tasting offers no swap", async () => {
  await showTasting(
    aTasting({ completedAt: "2026-12-01T20:00:00Z", drams: [aDram({ bottleId: null, available: false })] }),
  );

  expect(screen.queryByRole("link", { name: /austauschen$/u })).not.toBeInTheDocument();
});

test("a Tasting made by hand says so and advises where smoky whiskies go", async () => {
  await showTasting(aTasting({ thread: null, drams: [aDram({ smoke: null, richness: null })] }));

  expect(screen.getByText("Von Hand zusammengestellt")).toBeVisible();
  expect(screen.getByText(byHandAdvice)).toBeVisible();
});

test("a title that only repeats the kind of evening is shown once", async () => {
  await showTasting(aTasting({ title: "Whisky-Tasting" }));

  expect(screen.getAllByText("Whisky-Tasting")).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name: "Whisky-Tasting" })).toBeVisible();
});

test("a suggested Tasting whose thread was dropped is not taken for one made by hand", async () => {
  await showTasting(aTasting({ thread: null, drams: [aDram({ id: "d1", smoke: null }), aDram({ id: "d2" })] }));

  expect(screen.queryByText("Von Hand zusammengestellt")).not.toBeInTheDocument();
});

test("the preparation tells how much each bottle needs for all Tasters", async () => {
  await showTasting(aTasting({ tasters: 7 }));

  expect(screen.getByRole("heading", { level: 2, name: "Vorbereitung" })).toBeVisible();
  expect(screen.getByText("Ist in jeder Flasche genug? Ihr braucht je 14 cl.")).toBeVisible();
  for (const step of [
    "Ein Glas pro Person, am besten bauchig und oben enger",
    "Wasser zum Trinken und ein paar Tropfen für den Whisky",
    "Brot oder milde Cracker, nichts Scharfes",
    "Vorher etwas essen",
    "Klärt, wie alle ohne eigenes Auto nach Hause kommen",
  ]) {
    expect(screen.getByText(step)).toBeVisible();
  }
});

test("leads back to the Cabinet's Tastings", async () => {
  await showTasting();

  expect(screen.getByRole("link", { name: "Zurück zu den Tastings" })).toHaveAttribute("href", "/cabinets/c1/tastings");
});

test("a planned Tasting leads to changing its Line-up", async () => {
  await showTasting();

  expect(screen.getByRole("link", { name: "Flaschen und Reihenfolge ändern" })).toHaveAttribute(
    "href",
    "/tastings/t1/line-up",
  );
});

test("a completed Tasting can no longer be changed", async () => {
  await showTasting(aTasting({ completedAt: "2026-12-02T20:00:00Z" }));

  expect(screen.queryByRole("link", { name: "Flaschen und Reihenfolge ändern" })).not.toBeInTheDocument();
});

test("a planned Tasting can be started at its first Dram", async () => {
  await showTasting();

  expect(screen.getByRole("link", { name: "Tasting starten" })).toHaveAttribute("href", "/tastings/t1/guide?dram=1");
});

test("a completed Tasting is not started again", async () => {
  await showTasting(aTasting({ completedAt: "2026-12-01T22:00:00Z" }));

  expect(screen.queryByRole("link", { name: "Tasting starten" })).not.toBeInTheDocument();
});
