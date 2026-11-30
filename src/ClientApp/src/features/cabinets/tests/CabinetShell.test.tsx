import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetShell } from "../CabinetShell";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";

const home = aCabinet({ id: "c1", name: "Zuhause" });

function renderShell(path = "/cabinets/c1") {
  server.use(cabinetHandlers.detail(home));
  return renderWithProviders(
    <CabinetShell
      cabinetId="c1"
      account={<a href="/account">Konto</a>}
      addBottle={<button type="button">Flasche hinzufügen</button>}
    >
      <p>Inhalt</p>
    </CabinetShell>,
    { path },
  );
}

test("the Cabinet's name heads the page, next to the way to the account", async () => {
  renderShell();

  expect(await screen.findByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  expect(screen.getByText("Barschrank")).toBeVisible();
  expect(screen.getByRole("link", { name: "Konto" })).toBeVisible();
  expect(screen.getByText("Inhalt")).toBeVisible();
});

test("the bottom bar leads to the Bottles and to the Menu, with adding a Bottle between them", async () => {
  renderShell();

  const bottomBar = await screen.findByRole("navigation", { name: "Barschrank" });
  const links = within(bottomBar).getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/cabinets/c1", "/cabinets/c1/menu"]);
  expect(links.map((link) => link.textContent)).toEqual(["▤Flaschen", "▦Karte"]);
  expect(within(bottomBar).getByRole("button", { name: "Flasche hinzufügen" })).toBeVisible();
  expect(bottomBar.textContent).toBe("▤FlaschenFlasche hinzufügen▦Karte");
});

test("the bottom bar marks where the Owner is", async () => {
  renderShell("/cabinets/c1/menu");

  const bottomBar = await screen.findByRole("navigation", { name: "Barschrank" });
  expect(within(bottomBar).getByRole("link", { name: "Karte" })).toHaveAttribute("aria-current", "page");
  expect(within(bottomBar).getByRole("link", { name: "Flaschen" })).not.toHaveAttribute("aria-current");
});
