import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetBottles } from "../CabinetBottles";
import { aListedBottle, bottleHandlers } from "../bottleHandlers";

test("an empty Cabinet offers one way forward: adding the first Bottle", async () => {
  server.use(bottleHandlers.list("c1", []));
  const { person } = renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
  expect(screen.getByText("Fotografiere eine Flasche, Amber Row füllt die Angaben für dich aus.")).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Erste Flasche hinzufügen" }));

  const sheet = await screen.findByRole("dialog", { name: "Flasche hinzufügen" });
  expect(within(sheet).getByRole("link", { name: /Ohne Foto fortfahren/u })).toHaveAttribute(
    "href",
    "/bottles/new?cabinet=c1",
  );
});

test("the Bottles are listed under one heading per Spirit Category, in the fixed order", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({ id: "b1", name: "Diplomático", spiritCategory: "rum", style: "Añejo", ageInYears: 12 }),
      aListedBottle({ id: "b2", name: "Lagavulin 16", spiritCategory: "whisky", ageInYears: 16, alcoholByVolume: 43 }),
      aListedBottle({ id: "b3", name: "Monkey 47", spiritCategory: "gin", style: "Dry Gin", alcoholByVolume: 47 }),
      aListedBottle({ id: "b4", name: "Talisker 10", spiritCategory: "whisky", ageInYears: 10, alcoholByVolume: 45.8 }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.textContent)).toEqual(["Whisky", "Rum", "Gin"]);
  const whisky = screen.getByRole("region", { name: "Whisky" });
  expect(
    within(whisky)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Lagavulin 16Amber Spirit · 16 Jahre · 43 %›", "Talisker 10Amber Spirit · 10 Jahre · 45,8 %›"]);
  expect(within(whisky).getByRole("link", { name: /Lagavulin 16/u })).toHaveAttribute("href", "/bottles/b2");
  expect(screen.getByText("4 Flaschen auf der Karte")).toBeVisible();
});

test("a row shows only the facts the Bottle has", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({
        name: "Cointreau",
        spiritCategory: "liqueur",
        style: null,
        ageInYears: 1,
        alcoholByVolume: null,
      }),
      aListedBottle({
        id: "b2",
        name: "Unbekannt",
        spiritCategory: "other",
        style: null,
        ageInYears: null,
        alcoholByVolume: null,
      }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByRole("link", { name: /Cointreau/u })).toHaveTextContent(/^Cointreau1 Jahr›$/u);
  expect(screen.getByRole("link", { name: /Unbekannt/u })).toHaveTextContent(/^Unbekannt›$/u);
  expect(screen.getByRole("heading", { name: "Likör" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Sonstiges" })).toBeVisible();
  expect(screen.getByText("2 Flaschen auf der Karte")).toBeVisible();
});

test("one Bottle on the Menu is counted in the singular", async () => {
  server.use(bottleHandlers.list("c1", [aListedBottle(), aListedBottle({ id: "b2", onMenu: false })]));
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  expect(await screen.findByText("1 Flasche auf der Karte")).toBeVisible();
});

test("every Spirit Category has its German heading", async () => {
  const categories = [
    "whisky",
    "brandy-and-cognac",
    "rum",
    "gin",
    "vodka",
    "tequila-and-mezcal",
    "liqueur",
    "other",
  ] as const;
  server.use(
    bottleHandlers.list(
      "c1",
      categories.map((spiritCategory) => aListedBottle({ id: spiritCategory, spiritCategory })),
    ),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.textContent)).toEqual([
    "Whisky",
    "Brandy & Cognac",
    "Rum",
    "Gin",
    "Wodka",
    "Tequila & Mezcal",
    "Likör",
    "Sonstiges",
  ]);
});

test("a row shows the Bottle's photo, or the bottle outline without one", async () => {
  server.use(
    bottleHandlers.list("c1", [
      aListedBottle({ id: "b1", name: "Metaxa 12 Stars", photoUrl: "http://localhost:9000/photos/abc" }),
      aListedBottle({ id: "b2", name: "Metaxa 7 Stars", photoUrl: null }),
    ]),
  );
  renderWithProviders(<CabinetBottles cabinetId="c1" />);

  const withPhoto = await screen.findByRole("link", { name: /Metaxa 12 Stars/u });
  expect(withPhoto.querySelector("img")).toHaveAttribute("src", "http://localhost:9000/photos/abc");
  expect(screen.getByRole("link", { name: /Metaxa 7 Stars/u }).querySelector("img")).toBeNull();
});
