import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ListedTasting } from "../../../apiClient/generated/data-contracts";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { TastingList } from "../TastingList";
import { aListedTasting, tastingHandlers } from "../tastingHandlers";

async function showList(tastings: ListedTasting[]) {
  server.use(tastingHandlers.list("c1", tastings));
  const shown = renderWithProviders(<TastingList cabinetId="c1" />);
  await screen.findByRole("heading", { level: 1, name: "Whisky-Tastings" });
  return shown;
}

function rowsOf(section: string) {
  return within(screen.getByRole("region", { name: section })).getAllByRole("link");
}

const evening = (title: string, completedAt: string, favouriteName: string | null = null) =>
  aListedTasting({ id: title, title, completedAt, favouriteName });

test("planned Tastings come before past evenings, each leading to its Tasting", async () => {
  await showList([
    evening("Abend im Herbst", "2026-10-03T21:00:00Z"),
    aListedTasting({ id: "t2", title: "Für Samstag" }),
  ]);

  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
    "Geplant",
    "Bisherige Abende",
  ]);
  expect(rowsOf("Geplant")[0]).toHaveAccessibleName("Für Samstag Geplant · 2 Proben");
  expect(rowsOf("Geplant")[0]).toHaveAttribute("href", "/tastings/t2");
  expect(rowsOf("Bisherige Abende")[0]).toHaveAttribute("href", "/tastings/Abend%20im%20Herbst");
});

test("a past evening shows its day in Berlin and the Favourite, the latest evening first", async () => {
  await showList([
    evening("Früher", "2026-10-03T12:00:00Z"),
    evening("Später", "2026-11-14T23:30:00Z", "Lagavulin 16"),
  ]);

  const [later, earlier] = rowsOf("Bisherige Abende");
  expect(later).toHaveAccessibleName("Später 15. November 2026 · Favorit: Lagavulin 16");
  expect(earlier).toHaveAccessibleName("Früher 3. Oktober 2026");
});

test("a section without entries is absent", async () => {
  await showList([aListedTasting()]);

  expect(screen.getByRole("region", { name: "Geplant" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Bisherige Abende" })).not.toBeInTheDocument();
});

test("past evenings alone leave no planned section", async () => {
  await showList([evening("Früher", "2026-10-03T12:00:00Z")]);

  expect(screen.getByRole("region", { name: "Bisherige Abende" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Geplant" })).not.toBeInTheDocument();
});

test("without any Tasting the list invites to the first one", async () => {
  await showList([]);

  const invitation = screen.getByRole("region", { name: "Heute kommen Freunde?" });
  expect(invitation.querySelectorAll('svg[data-state="full"]')).toHaveLength(3);
  expect(screen.getByText(/^Such dir aus, wie viele Flaschen/u)).toBeVisible();
  expect(screen.queryByRole("region", { name: "Geplant" })).not.toBeInTheDocument();
});

test("a row pictures each Dram, with a glyph where there is no photo", async () => {
  await showList([
    aListedTasting({
      drams: [
        { name: "Glenfiddich 12", photoUrl: "/photos/glen.webp" },
        { name: "Lagavulin 16", photoUrl: null },
      ],
    }),
  ]);

  const pictures = within(screen.getByRole("region", { name: "Geplant" })).getAllByTestId("thumbnail");
  expect(pictures).toHaveLength(2);
  expect(pictures.map((picture) => picture.querySelector("img")?.getAttribute("src"))).toEqual([
    "/photos/glen.webp",
    undefined,
  ]);
  expect(pictures.map((picture) => picture.querySelector("svg") === null)).toEqual([true, false]);
});

test("a long title stays complete", async () => {
  const title = "Vom-Obstgarten-ans-Lagerfeuer-und-wieder-zurück-durch-den-ganzen-langen-Winter";
  await showList([aListedTasting({ title })]);

  expect(screen.getByText(title)).toBeVisible();
});

test("the way back leads to the Cabinet", async () => {
  await showList([]);

  expect(screen.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute("href", "/cabinets/c1");
});

test("offline, the list held on the device stays readable", async () => {
  await showList([aListedTasting()]);

  goOffline();

  expect(rowsOf("Geplant")).toHaveLength(1);
});

test.each([
  ["without any Tasting", []],
  ["with Tastings", [aListedTasting()]],
])("%s a new one can be started", async (_case, tastings) => {
  await showList(tastings);

  expect(screen.getByRole("link", { name: "Neues Whisky-Tasting" })).toHaveAttribute(
    "href",
    "/tastings/new/by-hand?cabinet=c1",
  );
});

test("offline, no new Tasting can be started", async () => {
  await showList([]);

  goOffline();

  expect(screen.queryByRole("link", { name: "Neues Whisky-Tasting" })).not.toBeInTheDocument();
  expect(offlineStateOf(screen.getByRole("button", { name: "Neues Whisky-Tasting" }))).toEqual(needingConnection);
});
