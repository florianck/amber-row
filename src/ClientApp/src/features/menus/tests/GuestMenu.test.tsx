import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { SpiritCategory } from "../../../apiClient/generated/data-contracts";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { GuestMenu } from "../GuestMenu";
import { aMenu, aMenuBottle, menuHandlers } from "../menuHandlers";

const lagavulin = aMenuBottle({
  id: "w1",
  name: "Lagavulin 16",
  spiritCategory: "whisky",
  style: "Single Malt",
  country: "GB",
  region: "Islay",
  ageInYears: 16,
  alcoholByVolume: 43,
});
const ardbeg = aMenuBottle({
  id: "w2",
  name: "Ardbeg Uigeadail",
  spiritCategory: "whisky",
  style: null,
  country: "GB",
  region: null,
  ageInYears: null,
  alcoholByVolume: 54.2,
});
const hendricks = aMenuBottle({
  id: "g1",
  name: "Hendrick's",
  spiritCategory: "gin",
  style: null,
  country: null,
  region: null,
  ageInYears: null,
  alcoholByVolume: null,
  photoUrls: ["http://localhost:9000/photos/k1", "http://localhost:9000/photos/k2"],
});

const menu = aMenu({
  cabinetName: "Zuhause",
  sections: [
    { spiritCategory: "whisky", bottles: [ardbeg, lagavulin] },
    { spiritCategory: "gin", bottles: [hendricks] },
  ],
});

function renderMenu(spiritCategory?: SpiritCategory) {
  server.use(menuHandlers.menu("c1", menu));
  return renderWithProviders(<GuestMenu cabinetId="c1" spiritCategory={spiritCategory} preview={false} />, {
    path: spiritCategory === undefined ? "/menu/c1" : `/menu/c1?spiritCategory=${spiritCategory}`,
  });
}

test("a Guest sees the Cabinet's name and its Bottles under one heading per Spirit Category", async () => {
  renderMenu();

  expect(await screen.findByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  expect(screen.getByText("Die Karte")).toBeVisible();
  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Whisky", "Gin"]);
  const whisky = screen.getByRole("region", { name: "Whisky" });
  expect(
    within(whisky)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Ardbeg Uigeadail54,2 %Vereinigtes Königreich", "Lagavulin 1616 J.Single Malt · Islay"]);
  expect(within(screen.getByRole("region", { name: "Gin" })).getByRole("link")).toHaveTextContent(/^Hendrick's$/u);
  expect(screen.getByText("Wohl bekomm's.")).toBeVisible();
});

test("each Bottle opens its own page on the Menu", async () => {
  renderMenu();

  expect(await screen.findByRole("link", { name: /Lagavulin 16/u })).toHaveAttribute("href", "/menu/c1/w1");
  expect(screen.getByRole("link", { name: /Lagavulin 16/u }).querySelector("img")).toBeNull();
  expect(screen.getByRole("link", { name: /Hendrick's/u }).querySelector("img")).toHaveAttribute(
    "src",
    "http://localhost:9000/photos/k1",
  );
});

test("a Bottle's photo on the Menu is loaded with CORS, like everywhere else", async () => {
  renderMenu();

  const row = await screen.findByRole("link", { name: /Hendrick's/u });
  expect(row.querySelector("img")).toHaveAttribute("crossorigin", "anonymous");
});

test("the chips show every Spirit Category on the Menu, with all of them chosen at first", async () => {
  renderMenu();

  const chips = within(await screen.findByRole("navigation", { name: "Spirituosenarten" })).getAllByRole("link");
  expect(chips.map((chip) => [chip.textContent, chip.getAttribute("href"), chip.getAttribute("aria-current")])).toEqual(
    [
      ["Alle", "/menu/c1", "page"],
      ["Whisky", "/menu/c1?spiritCategory=whisky", null],
      ["Gin", "/menu/c1?spiritCategory=gin", null],
    ],
  );
});

test("a chosen Spirit Category shows only its Bottles", async () => {
  renderMenu("gin");

  expect(await screen.findByRole("region", { name: "Gin" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Whisky" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Gin" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Alle" })).not.toHaveAttribute("aria-current");
});

test("the Menu is a drinks list, with no app navigation and nothing for the Owner", async () => {
  renderMenu();

  await screen.findByRole("heading", { level: 1, name: "Zuhause" });
  expect(screen.getAllByRole("navigation")).toHaveLength(1);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByText(/Bearbeiten|Nur für dich|Flaschen/u)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Zurück zum Barschrank" })).not.toBeInTheDocument();
});

function renderPreview(spiritCategory?: SpiritCategory) {
  server.use(menuHandlers.menu("c1", menu));
  return renderWithProviders(<GuestMenu cabinetId="c1" spiritCategory={spiritCategory} preview />, {
    path:
      spiritCategory === undefined ? "/menu/c1?preview=true" : `/menu/c1?spiritCategory=${spiritCategory}&preview=true`,
  });
}

test("an Owner previewing the Menu goes back to the Cabinet's Karte tab", async () => {
  renderPreview();

  const preview = await screen.findByRole("navigation", { name: "Gastansicht" });
  expect(within(preview).getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute(
    "href",
    "/cabinets/c1/menu",
  );
});

test("an Owner previewing the Menu stays in the preview while choosing chips and opening Bottles", async () => {
  renderPreview("gin");

  const chips = within(await screen.findByRole("navigation", { name: "Spirituosenarten" })).getAllByRole("link");
  expect(chips.map((chip) => [chip.textContent, chip.getAttribute("href"), chip.getAttribute("aria-current")])).toEqual(
    [
      ["Alle", "/menu/c1?preview=true", null],
      ["Whisky", "/menu/c1?spiritCategory=whisky&preview=true", null],
      ["Gin", "/menu/c1?spiritCategory=gin&preview=true", "page"],
    ],
  );
  expect(screen.getByRole("link", { name: /Hendrick's/u })).toHaveAttribute("href", "/menu/c1/g1?preview=true");
});

test("an empty Menu says that no Bottle is on it yet", async () => {
  server.use(menuHandlers.menu("c1", aMenu({ sections: [] })));
  renderWithProviders(<GuestMenu cabinetId="c1" spiritCategory={undefined} preview={false} />, { path: "/menu/c1" });

  expect(await screen.findByText("Noch stehen keine Flaschen auf der Karte.")).toBeVisible();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});
