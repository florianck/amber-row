import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { aDram, aTasting } from "../tastingHandlers";
import { lineUp, showTasting } from "./tastingPage";

function aPastTasting(overrides: Parameters<typeof aTasting>[0] = {}) {
  return aTasting({ completedAt: "2026-12-29T23:30:00Z", favouriteDramId: "d2", ...overrides });
}

const favourite = () => screen.queryByRole("region", { name: "Favorit des Abends" });

test("a Completed Tasting tells the date, the Favourite and what was tasted", async () => {
  await showTasting(aPastTasting());

  expect(screen.getByText("30. Dezember 2026")).toBeVisible();
  expect(within(screen.getByRole("region", { name: "Favorit des Abends" })).getByText("Lagavulin 16")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Das habt ihr probiert" })).toBeVisible();
  expect(lineUp()).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Glenfiddich 12" })).toHaveAttribute("href", "/bottles/b1");
  expect(screen.getByText("Von hell nach rauchig.")).toBeVisible();
  expect(screen.getByText("2 Proben · 4 Personen · je 2 cl")).toBeVisible();
  expect(screen.getByRole("link", { name: "Texte noch einmal lesen" })).toHaveAttribute(
    "href",
    "/tastings/t1/guide?dram=1",
  );
  expect(screen.getByRole("button", { name: "Tasting löschen" })).toBeVisible();
});

test("the tasted Whiskies are numbered in the order of the evening", async () => {
  await showTasting(aPastTasting());

  const [first, second] = lineUp();
  expect(within(first!).getByText("1")).toBeVisible();
  expect(within(second!).getByText("2")).toBeVisible();
});

test("opened later, it does not say goodbye again", async () => {
  await showTasting(aPastTasting());

  expect(screen.queryByText("Schön war’s.")).not.toBeInTheDocument();
  expect(screen.queryByText(/Flasche leer geworden/u)).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
});

test("nothing that belongs before the evening is offered", async () => {
  await showTasting(aPastTasting());

  expect(screen.queryByRole("link", { name: "Tasting starten" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Flaschen und Reihenfolge ändern" })).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Vorbereitung" })).not.toBeInTheDocument();
});

test("without a Favourite there is no Favourite", async () => {
  await showTasting(aPastTasting({ favouriteDramId: null }));

  expect(favourite()).not.toBeInTheDocument();
  expect(lineUp()).toHaveLength(2);
});

test("a deleted Bottle keeps its name and loses only its link", async () => {
  const gone = aDram({ id: "d2", bottleId: null, available: false });
  await showTasting(aPastTasting({ drams: [aDram({ name: "Glenfiddich 12" }), gone] }));

  expect(within(screen.getByRole("region", { name: "Favorit des Abends" })).getByText("Lagavulin 16")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Lagavulin 16" })).not.toBeInTheDocument();
  expect(screen.queryByText("Nicht mehr im Barschrank")).not.toBeInTheDocument();
  expect(lineUp()[0]).toHaveTextContent("›");
  expect(lineUp()[1]).not.toHaveTextContent("›");
});

test("a Tasting without introduction and Favourite still reads as an evening", async () => {
  await showTasting(aPastTasting({ thread: null, favouriteDramId: null }));

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Vom Obstgarten ans Lagerfeuer");
  expect(screen.getByText("2 Proben · 4 Personen · je 2 cl")).toBeVisible();
});

test("a Finished Bottle is simply part of the evening", async () => {
  await showTasting(aPastTasting({ drams: [aDram({ id: "d2", bottleId: "b2", available: false })] }));

  expect(screen.getByRole("link", { name: "Lagavulin 16" })).toHaveAttribute("href", "/bottles/b2");
  expect(screen.queryByText("Nicht mehr im Barschrank")).not.toBeInTheDocument();
});
