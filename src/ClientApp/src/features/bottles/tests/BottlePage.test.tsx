import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { BottlePage } from "../BottlePage";
import { aBottle, bottleHandlers } from "../bottleHandlers";

function renderBottle(overrides: Parameters<typeof aBottle>[0] = {}) {
  server.use(bottleHandlers.detail(aBottle({ id: "b1", cabinetId: "c1", ...overrides })));
  return renderWithProviders(<BottlePage bottleId="b1" />, { path: "/bottles/b1" });
}

test("the Bottle's page shows what a Guest will see: kind, name, producer, facts, description and Tasting Notes", async () => {
  renderBottle({ alcoholByVolume: 40.5 });

  expect(await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  expect(screen.getByText("Brandy & Cognac · Amber Spirit")).toBeVisible();
  expect(screen.getByText("Metaxa")).toBeVisible();
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Alter",
    "Vol.",
    "Inhalt",
    "Attika",
    "Nase",
    "Gaumen",
    "Abgang",
  ]);
  expect(screen.getAllByRole("definition").map((definition) => definition.textContent)).toEqual([
    "12 J.",
    "40,5 %",
    "700 ml",
    "Griechenland",
    "Honig, Rosenblätter, Rosinen",
    "Weich, Karamell, Eiche, Muskat",
    "Mittellang, warm und süß",
  ]);
  expect(screen.getByText("Griechischer Brandy, vermählt mit Muskatwein aus Samos und Rosenblättern.")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Verkostung" })).toBeVisible();
});

test("the Owner also sees their private note, the way to edit and the tool still to come", async () => {
  renderBottle();

  const note = await screen.findByRole("region", { name: "Nur für dich" });
  expect(note).toHaveTextContent("Geschenk von Niko, Athen 2025.");
  expect(screen.getByRole("button", { name: "Kartenseite" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Kartenseite" })).toHaveAccessibleDescription(
    "Die Kartenseite kommt bald.",
  );
  expect(screen.getByRole("link", { name: "Bearbeiten" })).toHaveAttribute("href", "/bottles/b1/edit");
  expect(screen.queryByText("Nicht auf der Karte")).toBeNull();
  expect(screen.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute("href", "/cabinets/c1");
});

test("a Bottle with only a name and a Spirit Category shows just those", async () => {
  renderBottle({
    name: "Monkey 47",
    spiritCategory: "gin",
    producer: null,
    style: null,
    country: null,
    region: null,
    ageInYears: null,
    alcoholByVolume: null,
    volumeInMillilitres: null,
    privateNote: null,
    texts: [{ language: "de", description: null, nose: null, palate: null, finish: null }],
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Monkey 47" })).toBeVisible();
  expect(screen.getByText("Gin")).toBeVisible();
  expect(screen.queryByRole("term")).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Verkostung" })).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Nur für dich" })).toHaveTextContent("Keine Notiz.");
});

test("origin reads as country with its region, or whichever of them is known", async () => {
  renderBottle({ country: "GB", region: null, ageInYears: 1, alcoholByVolume: null, volumeInMillilitres: 1000 });

  expect(await screen.findByText("Vereinigtes Königreich")).toBeVisible();
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Alter",
    "Inhalt",
    "Herkunft",
    "Nase",
    "Gaumen",
    "Abgang",
  ]);
  expect(screen.getByText("1 J.")).toBeVisible();
  expect(screen.getByText("1.000 ml")).toBeVisible();
});

test("a region without a country is the origin", async () => {
  renderBottle({ country: null, region: "Speyside", texts: [] });

  expect(await screen.findByText("Speyside")).toBeVisible();
  expect(screen.getAllByRole("term").at(-1)).toHaveTextContent("Herkunft");
});

test("only the Tasting Notes the Bottle has are listed", async () => {
  renderBottle({ texts: [{ language: "de", description: null, nose: null, palate: "Süß", finish: null }] });

  expect(await screen.findByRole("heading", { name: "Verkostung" })).toBeVisible();
  expect(screen.getByText("Süß")).toBeVisible();
  expect(screen.queryByText("Nase")).not.toBeInTheDocument();
});

test("texts come from the Bottle's Source Language", async () => {
  renderBottle({
    texts: [
      { language: "en", description: "Greek brandy.", nose: null, palate: null, finish: null },
      { language: "de", description: "Griechischer Brandy.", nose: null, palate: null, finish: null },
    ],
  });

  expect(await screen.findByText("Griechischer Brandy.")).toBeVisible();
  expect(screen.queryByText("Greek brandy.")).not.toBeInTheDocument();
});

test("the Owner sees when a Bottle is kept off the Menu", async () => {
  renderBottle({ offMenu: true, onMenu: false });

  expect(await screen.findByText("Nicht auf der Karte")).toBeVisible();
  expect(screen.queryByText("Ausgetrunken")).toBeNull();
});

test("the Owner sees when a Bottle is Finished, even if it is also Off-menu", async () => {
  renderBottle({ offMenu: true, finished: true, onMenu: false });

  expect(await screen.findByText("Ausgetrunken")).toBeVisible();
  expect(screen.queryByText("Nicht auf der Karte")).toBeNull();
});
