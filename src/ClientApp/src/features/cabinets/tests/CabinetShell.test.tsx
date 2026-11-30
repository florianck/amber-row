import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { CabinetShell } from "../CabinetShell";
import { aCabinet, cabinetHandlers } from "../cabinetHandlers";

const home = aCabinet({ id: "c1", name: "Zuhause" });
const office = aCabinet({ id: "c2", name: "Büro" });

function renderShell(path = "/cabinets/c1") {
  server.use(cabinetHandlers.detail(home), cabinetHandlers.list([office, home]));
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

test("the Cabinet's name opens a sheet with every Cabinet of the Owner, the current one marked", async () => {
  const { person } = renderShell();

  await person.click(await screen.findByRole("button", { name: "Zuhause" }));

  const sheet = await screen.findByRole("dialog", { name: "Barschränke" });
  expect(sheet).toHaveAccessibleDescription("Jeder Barschrank hat seine eigene Karte und seinen eigenen QR-Code.");
  const cabinets = within(within(sheet).getByRole("list", { name: "Deine Barschränke" })).getAllByRole("link");
  expect(cabinets.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["▤Büro", "/cabinets/c2"],
    ["▤Zuhause✓", "/cabinets/c1"],
  ]);
  expect(within(sheet).getByRole("link", { name: "Zuhause" })).toHaveAttribute("aria-current", "page");
  expect(within(sheet).getByRole("link", { name: "Büro" })).not.toHaveAttribute("aria-current");
});

test("the sheet leads to a new Cabinet and to the current Cabinet's settings", async () => {
  const { person } = renderShell();

  await person.click(await screen.findByRole("button", { name: "Zuhause" }));

  const sheet = await screen.findByRole("dialog", { name: "Barschränke" });
  expect(within(sheet).getByRole("link", { name: "Neuer Barschrank" })).toHaveAttribute("href", "/cabinets/new");
  const settings = within(sheet).getByRole("link", { name: "Einstellungen von „Zuhause“" });
  expect(settings).toHaveAttribute("href", "/cabinets/c1/settings");
  expect(settings).toHaveTextContent("⚙Einstellungen von „Zuhause“");
});

test("choosing another Cabinet closes the sheet and opens that Cabinet", async () => {
  const { person, router } = renderShell("/cabinets/c1/menu");

  await person.click(await screen.findByRole("button", { name: "Zuhause" }));
  await person.click(within(await screen.findByRole("dialog")).getByRole("link", { name: "Büro" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c2");
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
